import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { dataService } from '../services';
import { parseAmountToCents, formatCents } from '../domain/money';
import { TEMPLATES, templateById } from '../lib/templates';
import { getPrefs } from '../lib/prefs';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD'];

export default function NewTripPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const initialTemplate = templateById(
    (location.state as { template?: string } | null)?.template,
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [templateId, setTemplateId] = useState<string | null>(initialTemplate?.id ?? null);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState(getPrefs().defaultCurrency);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [budgetStr, setBudgetStr] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const [memberInput, setMemberInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const budgetCents = budgetStr.trim() ? parseAmountToCents(budgetStr) : undefined;
  const template = templateById(templateId ?? undefined);

  const createTrip = useMutation({
    mutationFn: () =>
      dataService.createTrip({
        name,
        currency,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        budgetCents: budgetCents ?? undefined,
        memberNames: members,
      }),
    onSuccess: (trip) => {
      queryClient.invalidateQueries();
      navigate(`/trips/${trip.id}`);
    },
    onError: (err) => setError(err instanceof Error ? err.message : String(err)),
  });

  function addMember() {
    const trimmed = memberInput.trim();
    if (!trimmed) return;
    if (members.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
      setError('That name is already in the list');
      return;
    }
    setMembers([...members, trimmed]);
    setMemberInput('');
    setError(null);
  }

  function next() {
    if (step === 1) {
      if (!name.trim()) return setError('Give the trip a name');
      if (budgetStr.trim() && budgetCents === null) return setError('Budget must be a valid amount');
      setError(null);
      setStep(2);
    } else if (step === 2) {
      if (members.length === 0) return setError('Add at least one member');
      setError(null);
      setStep(3);
    }
  }

  const stepTitle =
    step === 1 ? 'Trip basics' : step === 2 ? 'Who’s coming' : 'Review & create';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to="/trips"
          className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden /> Trips
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">New trip</h1>
        <div className="mt-4 flex items-center gap-2" aria-label={`Step ${step} of 3`}>
          {[1, 2, 3].map((s) => (
            <span
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-colors ${s <= step ? 'bg-blue-700' : 'bg-stone-200'}`}
            />
          ))}
        </div>
        <p className="mt-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
          Step {step} · {stepTitle}
        </p>
      </div>

      {step === 1 && (
        <div className="card space-y-5 p-6">
          <div>
            <span className="label">Start from a template (optional)</span>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplateId(templateId === t.id ? null : t.id)}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                    templateId === t.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-stone-200 bg-white text-stone-600 hover:border-blue-300'
                  }`}
                >
                  <span aria-hidden>{t.emoji}</span> {t.name}
                </button>
              ))}
            </div>
            {template && (
              <p className="mt-2 text-xs text-stone-500">
                {template.blurb} Typical budget for this kind of trip:{' '}
                {formatCents(template.suggestedBudgetCents, currency)} — yours stays empty unless
                you set one below.
              </p>
            )}
          </div>

          <label className="block">
            <span className="label">Trip name</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Where are you headed?"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Start date</span>
              <input
                type="date"
                className="input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="label">End date</span>
              <input
                type="date"
                className="input"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Currency</span>
              <select
                className="input"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Budget (optional)</span>
              <input
                className="input"
                inputMode="decimal"
                value={budgetStr}
                onChange={(e) => setBudgetStr(e.target.value)}
                placeholder="0.00"
              />
            </label>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="card space-y-4 p-6">
          <p className="text-sm text-stone-500">
            Add the people splitting costs — include yourself.
          </p>
          <div className="flex gap-2">
            <input
              className="input"
              value={memberInput}
              onChange={(e) => setMemberInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addMember();
                }
              }}
              placeholder="Member name"
            />
            <button type="button" onClick={addMember} className="btn-primary shrink-0">
              Add
            </button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {members.map((m) => (
              <li
                key={m}
                className="flex items-center gap-1.5 rounded-full bg-blue-50 py-1.5 pr-2 pl-3 text-sm font-medium text-blue-800"
              >
                {m}
                <button
                  type="button"
                  aria-label={`Remove ${m}`}
                  onClick={() => setMembers(members.filter((x) => x !== m))}
                  className="rounded-full px-1 text-blue-400 hover:bg-blue-100"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {step === 3 && (
        <div className="card space-y-3 p-6">
          <ReviewRow label="Trip" value={name} />
          <ReviewRow
            label="Dates"
            value={startDate ? `${startDate}${endDate ? ` → ${endDate}` : ''}` : 'Not set'}
          />
          <ReviewRow label="Currency" value={currency} />
          <ReviewRow
            label="Budget"
            value={
              budgetCents !== undefined && budgetCents !== null
                ? formatCents(budgetCents, currency)
                : 'Not set'
            }
          />
          <ReviewRow label="Members" value={members.join(', ')} />
          <ReviewRow
            label="Template"
            value={template ? `${template.emoji} ${template.name}` : 'None'}
          />
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((step - 1) as 1 | 2)}
            className="btn-secondary"
          >
            Back
          </button>
        )}
        {step < 3 ? (
          <button type="button" onClick={next} className="btn-primary flex-1">
            Continue
          </button>
        ) : (
          <button
            type="button"
            disabled={createTrip.isPending}
            onClick={() => createTrip.mutate()}
            className="btn-primary flex-1"
          >
            {createTrip.isPending ? 'Creating…' : 'Create trip'}
          </button>
        )}
      </div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-stone-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
