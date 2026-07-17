import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Plane, ReceiptText } from 'lucide-react';
import { dataService } from '../services';
import { useBundles } from '../lib/queries';
import { formatCents, parseAmountToCents } from '../domain/money';
import { computeEqualSplits, computePercentageSplits } from '../domain/split';
import { CATEGORIES } from '../ui/categories';
import { Avatar, EmptyState } from '../components/ui';
import type { ExpenseCategory, Split, SplitMethod, Trip } from '../domain/types';

export default function AddExpensePage() {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();
  const { data: bundles, isLoading } = useBundles();

  if (isLoading) return <div className="skeleton mx-auto h-96 max-w-2xl" />;

  const trips = (bundles ?? []).map((b) => b.trip);
  if (trips.length === 0) {
    return (
      <EmptyState
        icon={Plane}
        title="Create a trip first"
        body="Expenses live inside trips — set one up and come straight back."
        action={{ to: '/trips/new', label: 'Create a trip' }}
      />
    );
  }

  const trip = tripId ? trips.find((t) => t.id === tripId) : trips.length === 1 ? trips[0] : null;

  if (!tripId && !trip) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <h1 className="text-2xl font-bold tracking-tight">Add expense</h1>
        <p className="text-sm text-stone-500">Which trip is this expense for?</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {trips.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => navigate(`/trips/${t.id}/expenses/new`)}
              className="card card-hover p-5 text-left"
            >
              <p className="font-semibold">{t.name}</p>
              <p className="mt-0.5 text-sm text-stone-500">
                {t.members.length} members{t.startDate ? ` · ${t.startDate}` : ''}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <EmptyState
        icon={ReceiptText}
        title="Trip not found"
        body="It may have been deleted, or the session was reset."
        action={{ to: '/trips', label: 'Back to trips' }}
      />
    );
  }

  return <Wizard trip={trip} />;
}

const STEPS = ['Who paid?', 'Amount', 'Category', 'Participants', 'Split', 'Review'] as const;

function evenPercents(ids: string[]): Record<string, string> {
  const n = ids.length;
  const base = Math.floor(10000 / n) / 100;
  const last = Math.round((100 - base * (n - 1)) * 100) / 100;
  return Object.fromEntries(ids.map((id, i) => [id, String(i === n - 1 ? last : base)]));
}

function Wizard({ trip }: { trip: Trip }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const memberIds = trip.members.map((m) => m.id);

  const [step, setStep] = useState(0);
  const [paidBy, setPaidBy] = useState(memberIds[0] ?? '');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [participants, setParticipants] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(memberIds.map((id) => [id, true])),
  );
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal');
  const [percentStr, setPercentStr] = useState<Record<string, string>>({});
  const [customStr, setCustomStr] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const participantIds = memberIds.filter((id) => participants[id]);
  const amountCents = parseAmountToCents(amountStr);
  const memberName = (id: string) => trip.members.find((m) => m.id === id)?.name ?? 'Unknown';

  // Keep the percentage editor in sync with the chosen participants.
  useEffect(() => {
    setPercentStr((prev) => {
      const keys = Object.keys(prev);
      const same =
        keys.length === participantIds.length && participantIds.every((id) => id in prev);
      return same ? prev : evenPercents(participantIds.length ? participantIds : memberIds);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participantIds.join(',')]);

  function buildSplits(): { splits: Split[]; error: string | null } {
    if (amountCents === null || amountCents <= 0) {
      return { splits: [], error: 'Enter a valid amount first' };
    }
    if (participantIds.length === 0) {
      return { splits: [], error: 'Select at least one participant' };
    }
    if (splitMethod === 'equal') {
      return { splits: computeEqualSplits(amountCents, participantIds), error: null };
    }
    if (splitMethod === 'percentage') {
      const entries = participantIds.map((id) => ({
        memberId: id,
        percent: Number(percentStr[id] || '0'),
      }));
      if (entries.some((e) => Number.isNaN(e.percent) || e.percent < 0)) {
        return { splits: [], error: 'Percentages must be numbers ≥ 0' };
      }
      const total = entries.reduce((s, e) => s + e.percent, 0);
      if (Math.abs(total - 100) > 0.001) {
        return {
          splits: [],
          error: `Percentages sum to ${Math.round(total * 100) / 100}% — they must total 100%`,
        };
      }
      return {
        splits: computePercentageSplits(amountCents, entries).filter((s) => s.amountCents > 0),
        error: null,
      };
    }
    const parsed = participantIds.map((id) => {
      const raw = customStr[id]?.trim();
      return { memberId: id, amountCents: raw ? parseAmountToCents(raw) : 0 };
    });
    if (parsed.some((p) => p.amountCents === null)) {
      return { splits: [], error: 'Each share must be a valid amount' };
    }
    const splits = parsed
      .map((p) => ({ memberId: p.memberId, amountCents: p.amountCents! }))
      .filter((s) => s.amountCents > 0);
    const sum = splits.reduce((s, x) => s + x.amountCents, 0);
    if (sum !== amountCents) {
      const diff = amountCents - sum;
      return {
        splits: [],
        error: `${formatCents(Math.abs(diff), trip.currency)} ${diff > 0 ? 'left to assign' : 'over the total'}`,
      };
    }
    return { splits, error: null };
  }

  const preview = buildSplits();

  const addExpense = useMutation({
    mutationFn: (splits: Split[]) =>
      dataService.addExpense({
        tripId: trip.id,
        description: description.trim(),
        amountCents: amountCents!,
        paidBy,
        category,
        date,
        notes: notes.trim() || undefined,
        splitMethod,
        splits,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries();
      navigate(`/trips/${trip.id}`);
    },
    onError: (err) => setError(err instanceof Error ? err.message : String(err)),
  });

  function next() {
    if (step === 1) {
      if (!description.trim()) return setError('Give the expense a description');
      if (amountCents === null || amountCents <= 0) return setError('Enter a valid amount');
    }
    if (step === 3 && participantIds.length === 0)
      return setError('Select at least one participant');
    if (step === 4 && preview.error) return setError(preview.error);
    setError(null);
    setStep(step + 1);
  }

  function submit() {
    const { splits, error: splitError } = buildSplits();
    if (splitError) return setError(splitError);
    setError(null);
    addExpense.mutate(splits);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to={`/trips/${trip.id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> {trip.name}
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">Add expense</h1>
        <div className="mt-4 flex items-center gap-2" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
          {STEPS.map((label, i) => (
            <span
              key={label}
              className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-blue-700' : 'bg-stone-200'}`}
            />
          ))}
        </div>
        <p className="mt-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
          Step {step + 1} · {STEPS[step]}
        </p>
      </div>

      <div className="card p-6">
        {step === 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {trip.members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaidBy(m.id)}
                className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
                  paidBy === m.id
                    ? 'border-blue-600 bg-blue-50'
                    : 'border-stone-200 hover:border-blue-300'
                }`}
              >
                <Avatar name={m.name} />
                <span className="flex-1 font-medium">{m.name}</span>
                {paidBy === m.id && <Check className="size-4 text-blue-700" aria-hidden />}
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <label className="block">
              <span className="label">Description</span>
              <input
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What was it for?"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="label">Amount ({trip.currency})</span>
                <input
                  className="input text-lg font-semibold"
                  inputMode="decimal"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  placeholder="0.00"
                />
              </label>
              <label className="block">
                <span className="label">Date</span>
                <input
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            <label className="block">
              <span className="label">Notes (optional)</span>
              <input
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything the group should know"
              />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-2xl border p-4 text-center transition ${
                  category === c.id
                    ? 'border-blue-600 bg-blue-50'
                    : 'border-stone-200 hover:border-blue-300'
                }`}
              >
                <span className="text-2xl" aria-hidden>
                  {c.emoji}
                </span>
                <p className="mt-1 text-sm font-medium">{c.label}</p>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-2">
            <p className="mb-3 text-sm text-stone-500">Who shares this expense?</p>
            {trip.members.map((m) => (
              <label
                key={m.id}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition ${
                  participants[m.id]
                    ? 'border-blue-600 bg-blue-50'
                    : 'border-stone-200 hover:border-blue-300'
                }`}
              >
                <input
                  type="checkbox"
                  className="size-4 accent-blue-700"
                  checked={participants[m.id] ?? false}
                  onChange={(e) => setParticipants({ ...participants, [m.id]: e.target.checked })}
                />
                <Avatar name={m.name} size="sm" />
                <span className="font-medium">{m.name}</span>
              </label>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-200/60 p-1 text-sm font-medium">
              {(
                [
                  ['equal', 'Equal'],
                  ['percentage', 'By %'],
                  ['custom', 'Custom'],
                ] as [SplitMethod, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSplitMethod(id)}
                  className={`rounded-xl py-2 transition ${
                    splitMethod === id
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {participantIds.map((id) => {
                const share = preview.splits.find((s) => s.memberId === id);
                return (
                  <div key={id} className="flex items-center gap-3 text-sm">
                    <Avatar name={memberName(id)} size="sm" />
                    <span className="min-w-0 flex-1 truncate font-medium">{memberName(id)}</span>
                    {splitMethod === 'percentage' && (
                      <span className="flex items-center gap-1">
                        <input
                          className="input w-20 py-1.5 text-right"
                          inputMode="decimal"
                          value={percentStr[id] ?? ''}
                          onChange={(e) => setPercentStr({ ...percentStr, [id]: e.target.value })}
                          aria-label={`${memberName(id)} percentage`}
                        />
                        %
                      </span>
                    )}
                    {splitMethod === 'custom' && (
                      <input
                        className="input w-28 py-1.5 text-right"
                        inputMode="decimal"
                        value={customStr[id] ?? ''}
                        onChange={(e) => setCustomStr({ ...customStr, [id]: e.target.value })}
                        placeholder="0.00"
                        aria-label={`${memberName(id)} share`}
                      />
                    )}
                    <span className="w-20 text-right text-stone-500 tabular-nums">
                      {share ? formatCents(share.amountCents, trip.currency) : '—'}
                    </span>
                  </div>
                );
              })}
            </div>

            {splitMethod === 'percentage' && (
              <button
                type="button"
                onClick={() => setPercentStr(evenPercents(participantIds))}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Distribute evenly
              </button>
            )}

            <p
              className={`border-t border-stone-100 pt-3 text-xs ${preview.error ? 'text-amber-600' : 'text-stone-400'}`}
            >
              {preview.error ??
                `✓ Splits total ${formatCents(
                  preview.splits.reduce((s, x) => s + x.amountCents, 0),
                  trip.currency,
                )}`}
            </p>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-sm">
            <ReviewRow label="Description" value={description} />
            <ReviewRow
              label="Amount"
              value={amountCents !== null ? formatCents(amountCents, trip.currency) : '—'}
            />
            <ReviewRow label="Date" value={date} />
            <ReviewRow label="Paid by" value={memberName(paidBy)} />
            <ReviewRow
              label="Category"
              value={`${CATEGORIES.find((c) => c.id === category)?.emoji} ${CATEGORIES.find((c) => c.id === category)?.label}`}
            />
            <ReviewRow
              label="Split"
              value={`${splitMethod === 'equal' ? 'Equal' : splitMethod === 'percentage' ? 'By percentage' : 'Custom'} · ${participantIds.length} people`}
            />
            <div className="rounded-2xl bg-stone-50 p-4">
              {preview.splits.map((s) => (
                <div key={s.memberId} className="flex justify-between py-0.5">
                  <span className="text-stone-600">{memberName(s.memberId)}</span>
                  <span className="font-medium tabular-nums">
                    {formatCents(s.amountCents, trip.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className="btn-secondary">
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={next} className="btn-primary flex-1">
            Continue
          </button>
        ) : (
          <button
            type="button"
            disabled={addExpense.isPending}
            onClick={submit}
            className="btn-primary flex-1"
          >
            {addExpense.isPending ? 'Adding…' : 'Add expense'}
          </button>
        )}
      </div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-stone-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
