import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Plus,
  ReceiptText,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { dataService } from '../services';
import { useExpenses, useSettlements, useTrip } from '../lib/queries';
import { formatCents, parseAmountToCents } from '../domain/money';
import { computeBalances, computeSettlements } from '../domain/balances';
import { categoryTotals, tripStatus, tripTotal } from '../lib/derive';
import { exportTripCsv } from '../lib/csv';
import { CATEGORIES, categoryMeta } from '../ui/categories';
import {
  Avatar,
  BudgetRing,
  EmptyState,
  MeterBar,
  NetAmount,
  Pill,
  SectionCard,
  StatusPill,
} from '../components/ui';
import type { Expense, Settlement, SettlementRecord, Trip } from '../domain/types';

const TABS = [
  ['overview', 'Overview'],
  ['expenses', 'Expenses'],
  ['members', 'Members'],
  ['budget', 'Budget'],
  ['settle', 'Settle up'],
  ['receipts', 'Receipts'],
  ['settings', 'Settings'],
] as const;
type TabId = (typeof TABS)[number][0];

export default function TripDetailPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const { data: trip, isLoading } = useTrip(tripId);
  const { data: expenses = [] } = useExpenses(tripId);
  const { data: settlements = [] } = useSettlements(tripId);
  const [tab, setTab] = useState<TabId>('overview');

  if (isLoading) return <div className="skeleton h-64" />;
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

  const total = tripTotal(expenses);
  const balances = computeBalances(trip.members, expenses, settlements);
  const outstanding = balances.filter((b) => b.netCents > 0).reduce((s, b) => s + b.netCents, 0);

  return (
    <div className="space-y-6">
      <Link
        to="/trips"
        className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Trips
      </Link>

      {/* Hero banner */}
      <div className="relative overflow-hidden rounded-3xl bg-blue-700 p-6 text-white sm:p-8">
        <div
          aria-hidden
          className="absolute -top-24 -right-16 size-72 rounded-full bg-white/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <StatusPill status={tripStatus(trip)} />
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{trip.name}</h1>
            <p className="mt-1 text-sm text-blue-100">
              {trip.startDate
                ? `${trip.startDate}${trip.endDate ? ` → ${trip.endDate}` : ''} · `
                : ''}
              {trip.members.length} {trip.members.length === 1 ? 'member' : 'members'} ·{' '}
              {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
            </p>
          </div>
          <div className="min-w-52">
            <p className="text-sm text-blue-100">Total spent</p>
            <p className="text-3xl font-bold tabular-nums">{formatCents(total, trip.currency)}</p>
            {trip.budgetCents !== undefined && trip.budgetCents > 0 && (
              <>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25">
                  <div
                    className={`h-full rounded-full ${total > trip.budgetCents ? 'bg-red-400' : 'bg-white'}`}
                    style={{ width: `${Math.min(100, (total / trip.budgetCents) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-blue-100">
                  of {formatCents(trip.budgetCents, trip.currency)} budget
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex min-w-full gap-1 rounded-2xl bg-stone-200/60 p-1 text-sm font-medium sm:min-w-0">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-xl px-4 py-2 whitespace-nowrap transition ${
                tab === id
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <OverviewTab trip={trip} expenses={expenses} outstanding={outstanding} onGoTo={setTab} />}
      {tab === 'expenses' && <ExpensesTab trip={trip} expenses={expenses} />}
      {tab === 'members' && <MembersTab trip={trip} expenses={expenses} settlements={settlements} />}
      {tab === 'budget' && <BudgetTab trip={trip} total={total} />}
      {tab === 'settle' && <SettleTab trip={trip} expenses={expenses} settlements={settlements} />}
      {tab === 'receipts' && (
        <EmptyState
          icon={Upload}
          title="Upload your first receipt"
          body="Receipt storage and OCR scanning arrive in Phase 2 — for now, keep expense notes in the expense itself."
        />
      )}
      {tab === 'settings' && <SettingsTab trip={trip} expenses={expenses} />}
    </div>
  );
}

/* ---------- Overview ---------- */

function OverviewTab({
  trip,
  expenses,
  outstanding,
  onGoTo,
}: {
  trip: Trip;
  expenses: Expense[];
  outstanding: number;
  onGoTo: (tab: TabId) => void;
}) {
  const total = tripTotal(expenses);
  const perFamily = trip.members.length ? Math.round(total / trip.members.length) : 0;
  const cats = categoryTotals(expenses);
  const maxCat = Math.max(...cats.map((c) => c.cents), 1);
  const recent = [...expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const [copied, setCopied] = useState(false);

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <SectionCard title="Quick actions" className="lg:col-span-1">
        <div className="grid gap-2">
          <Link to={`/trips/${trip.id}/expenses/new`} className="btn-primary justify-start">
            <Plus className="size-4" aria-hidden /> Add expense
          </Link>
          <button type="button" onClick={copyInvite} className="btn-secondary justify-start">
            <UserPlus className="size-4" aria-hidden />
            {copied ? 'Link copied' : 'Invite members'}
          </button>
          <button
            type="button"
            onClick={() => exportTripCsv(trip, expenses)}
            className="btn-secondary justify-start"
          >
            <Download className="size-4" aria-hidden /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => onGoTo('budget')}
            className="btn-secondary justify-start"
          >
            {trip.budgetCents ? 'Review budget' : 'Set a budget'}
          </button>
        </div>
        <dl className="mt-5 space-y-2 border-t border-stone-100 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-stone-500">Per family (equal share)</dt>
            <dd className="font-medium tabular-nums">{formatCents(perFamily, trip.currency)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-stone-500">Outstanding</dt>
            <dd className="font-medium tabular-nums">
              {formatCents(outstanding, trip.currency)}
            </dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Recent activity" className="lg:col-span-1">
        {recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-400">
            No expenses yet — add the first one.
          </p>
        ) : (
          <ul className="space-y-3">
            {recent.map((e) => (
              <li key={e.id} className="flex items-center gap-3">
                <span className="text-xl" aria-hidden>
                  {categoryMeta(e.category).emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{e.description}</span>
                  <span className="block text-xs text-stone-500">{e.date}</span>
                </span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatCents(e.amountCents, trip.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard title="Where the money goes" className="lg:col-span-1">
        {cats.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-400">Nothing to break down yet.</p>
        ) : (
          <ul className="space-y-3">
            {cats.map(({ cat, cents }) => (
              <li key={cat.id}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-stone-700">
                    <span aria-hidden>{cat.emoji}</span> {cat.label}
                  </span>
                  <span className="text-stone-600 tabular-nums">
                    {formatCents(cents, trip.currency)}
                  </span>
                </div>
                <MeterBar pct={(cents / maxCat) * 100} className="mt-1.5" />
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

/* ---------- Expenses ---------- */

function ExpensesTab({ trip, expenses }: { trip: Trip; expenses: Expense[] }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [payer, setPayer] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const deleteExpense = useMutation({
    mutationFn: (expenseId: string) => dataService.deleteExpense(trip.id, expenseId),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const memberName = (id: string) => trip.members.find((m) => m.id === id)?.name ?? 'Unknown';

  const filtered = useMemo(
    () =>
      [...expenses]
        .filter(
          (e) =>
            (!search || e.description.toLowerCase().includes(search.toLowerCase())) &&
            (!category || e.category === category) &&
            (!payer || e.paidBy === payer),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, search, category, payer],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="input max-w-xs"
          placeholder="Search expenses…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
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
          value={payer}
          onChange={(e) => setPayer(e.target.value)}
          aria-label="Filter by payer"
        >
          <option value="">Paid by anyone</option>
          {trip.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <Link to={`/trips/${trip.id}/expenses/new`} className="btn-primary ml-auto">
          <Plus className="size-4" aria-hidden /> Add expense
        </Link>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ReceiptText}
            title={expenses.length === 0 ? 'No expenses yet' : 'Nothing matches those filters'}
            body={
              expenses.length === 0
                ? 'Whoever pays, logs it — takes ten seconds.'
                : 'Try clearing the search or filters.'
            }
            action={
              expenses.length === 0
                ? { to: `/trips/${trip.id}/expenses/new`, label: 'Add expense' }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="card divide-y divide-stone-100">
          {filtered.map((e) => {
            const isOpen = expanded === e.id;
            return (
              <div key={e.id}>
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : e.id)}
                  className="flex w-full items-center gap-3 p-4 text-left hover:bg-stone-50 sm:gap-4"
                  aria-expanded={isOpen}
                >
                  <span className="text-2xl" aria-hidden>
                    {categoryMeta(e.category).emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{e.description}</span>
                    <span className="block text-xs text-stone-500">
                      {e.date} · paid by {memberName(e.paidBy)} ·{' '}
                      {e.splitMethod === 'equal'
                        ? `equal (${e.splits.length})`
                        : e.splitMethod === 'percentage'
                          ? 'by %'
                          : 'custom'}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatCents(e.amountCents, trip.currency)}
                  </span>
                </button>
                {isOpen && (
                  <div className="flex flex-wrap items-start justify-between gap-3 bg-stone-50/60 px-4 pt-1 pb-4 sm:px-14">
                    <ul className="space-y-1 text-sm">
                      {e.splits.map((s) => (
                        <li key={s.memberId} className="flex items-center gap-2">
                          <Avatar name={memberName(s.memberId)} size="sm" />
                          <span className="text-stone-600">{memberName(s.memberId)}</span>
                          <span className="font-medium tabular-nums">
                            {formatCents(s.amountCents, trip.currency)}
                          </span>
                        </li>
                      ))}
                      {e.notes && <li className="pt-1 text-xs text-stone-500">“{e.notes}”</li>}
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm('Delete this expense?')) deleteExpense.mutate(e.id);
                      }}
                      className="btn-ghost text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="size-4" aria-hidden /> Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Members ---------- */

function MembersTab({
  trip,
  expenses,
  settlements,
}: {
  trip: Trip;
  expenses: Expense[];
  settlements: SettlementRecord[];
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const balances = computeBalances(trip.members, expenses, settlements);

  const addMember = useMutation({
    mutationFn: (n: string) => dataService.addMember(trip.id, n),
    onSuccess: () => {
      queryClient.invalidateQueries();
      setName('');
      setError(null);
    },
    onError: (err) => setError(err instanceof Error ? err.message : String(err)),
  });
  const removeMember = useMutation({
    mutationFn: (memberId: string) => dataService.removeMember(trip.id, memberId),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (err) => setError(err instanceof Error ? err.message : String(err)),
  });

  return (
    <div className="space-y-4">
      <div className="flex max-w-md gap-2">
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addMember.mutate(name);
            }
          }}
          placeholder="Member name"
        />
        <button type="button" onClick={() => addMember.mutate(name)} className="btn-primary shrink-0">
          <UserPlus className="size-4" aria-hidden /> Add
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {balances.map((b) => {
          const member = trip.members.find((m) => m.id === b.memberId)!;
          return (
            <div key={b.memberId} className="card p-5">
              <div className="flex items-center gap-3">
                <Avatar name={member.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{member.name}</p>
                  <NetAmount netCents={b.netCents} currency={trip.currency} />
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${member.name}`}
                  onClick={() => removeMember.mutate(b.memberId)}
                  className="btn-ghost px-2 text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-stone-100 pt-3 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">Paid</dt>
                  <dd className="font-medium tabular-nums">
                    {formatCents(b.paidCents, trip.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Share</dt>
                  <dd className="font-medium tabular-nums">
                    {formatCents(b.owedCents, trip.currency)}
                  </dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Budget ---------- */

function BudgetTab({ trip, total }: { trip: Trip; total: number }) {
  const queryClient = useQueryClient();
  const [budgetStr, setBudgetStr] = useState(
    trip.budgetCents ? (trip.budgetCents / 100).toFixed(2) : '',
  );
  const [error, setError] = useState<string | null>(null);

  const saveBudget = useMutation({
    mutationFn: (budgetCents: number) => dataService.updateTrip(trip.id, { budgetCents }),
    onSuccess: () => {
      queryClient.invalidateQueries();
      setError(null);
    },
  });

  function save() {
    const cents = parseAmountToCents(budgetStr);
    if (cents === null || cents === 0) return setError('Enter a valid budget amount');
    saveBudget.mutate(cents);
  }

  const hasBudget = trip.budgetCents !== undefined && trip.budgetCents > 0;
  const remaining = hasBudget ? trip.budgetCents! - total : 0;
  const perFamily = trip.members.length ? Math.round(total / trip.members.length) : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Budget health">
        {hasBudget ? (
          <div className="flex flex-wrap items-center gap-6">
            <BudgetRing spentCents={total} budgetCents={trip.budgetCents!} currency={trip.currency} />
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-stone-500">Spent</dt>
                <dd className="text-lg font-bold tabular-nums">
                  {formatCents(total, trip.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">{remaining >= 0 ? 'Remaining' : 'Over budget'}</dt>
                <dd
                  className={`text-lg font-bold tabular-nums ${remaining >= 0 ? 'text-emerald-700' : 'text-red-600'}`}
                >
                  {formatCents(Math.abs(remaining), trip.currency)}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Per family so far</dt>
                <dd className="font-medium tabular-nums">
                  {formatCents(perFamily, trip.currency)}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="py-4 text-sm text-stone-500">
            No budget set yet — add one and the trip card, banner and insights start tracking it.
          </p>
        )}
        <div className="mt-5 flex max-w-sm gap-2 border-t border-stone-100 pt-4">
          <input
            className="input"
            inputMode="decimal"
            value={budgetStr}
            onChange={(e) => setBudgetStr(e.target.value)}
            placeholder={`Budget in ${trip.currency}`}
            aria-label="Trip budget"
          />
          <button type="button" onClick={save} className="btn-primary shrink-0">
            {hasBudget ? 'Update' : 'Set budget'}
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </SectionCard>

      <SectionCard title="Recommendations">
        <ul className="space-y-3 text-sm">
          {!hasBudget && (
            <li className="rounded-xl bg-blue-50 p-3 text-blue-900">
              Set a budget to get over/under alerts on the dashboard and trip cards.
            </li>
          )}
          {hasBudget && remaining < 0 && (
            <li className="rounded-xl bg-red-50 p-3 text-red-900">
              You're {formatCents(-remaining, trip.currency)} over budget. Review the biggest
              categories in the Overview tab.
            </li>
          )}
          {hasBudget && remaining >= 0 && total / trip.budgetCents! >= 0.85 && (
            <li className="rounded-xl bg-amber-50 p-3 text-amber-900">
              You've used {Math.round((total / trip.budgetCents!) * 100)}% of the budget — plan the
              remaining spend carefully.
            </li>
          )}
          {hasBudget && total / trip.budgetCents! < 0.85 && (
            <li className="rounded-xl bg-emerald-50 p-3 text-emerald-900">
              Budget looks healthy. Keep logging expenses as they happen so this stays accurate.
            </li>
          )}
        </ul>
      </SectionCard>
    </div>
  );
}

/* ---------- Settle ---------- */

function SettleTab({
  trip,
  expenses,
  settlements,
}: {
  trip: Trip;
  expenses: Expense[];
  settlements: SettlementRecord[];
}) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const suggestions = computeSettlements(computeBalances(trip.members, expenses, settlements));
  const memberName = (id: string) => trip.members.find((m) => m.id === id)?.name ?? 'Unknown';

  const record = useMutation({
    mutationFn: (s: Settlement) =>
      dataService.recordSettlement({
        tripId: trip.id,
        fromMemberId: s.fromMemberId,
        toMemberId: s.toMemberId,
        amountCents: s.amountCents,
      }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
  const unrecord = useMutation({
    mutationFn: (settlementId: string) => dataService.deleteSettlement(trip.id, settlementId),
    onSuccess: () => queryClient.invalidateQueries(),
  });

  async function copySummary() {
    const text = suggestions
      .map(
        (s) =>
          `${memberName(s.fromMemberId)} pays ${memberName(s.toMemberId)} ${formatCents(s.amountCents, trip.currency)}`,
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(`${trip.name} — settle up:\n${text}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.alert(text);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {suggestions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ReceiptText}
            title="All settled up"
            body={
              settlements.length > 0
                ? 'Every payment is recorded — nobody owes anything. 🎉'
                : 'Nobody owes anything on this trip. 🎉'
            }
          />
        </div>
      ) : (
        <>
          <p className="text-sm text-stone-500">
            {suggestions.length} {suggestions.length === 1 ? 'payment settles' : 'payments settle'}{' '}
            the whole trip — mark each one paid when the money changes hands:
          </p>
          <div className="card divide-y divide-stone-100">
            {suggestions.map((s, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-3 p-4">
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
                  <button
                    type="button"
                    disabled={record.isPending}
                    onClick={() => record.mutate(s)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Check className="size-3.5" aria-hidden /> Mark paid
                  </button>
                </span>
              </div>
            ))}
          </div>
          <button type="button" onClick={copySummary} className="btn-secondary w-full">
            <Copy className="size-4" aria-hidden />
            {copied ? 'Copied' : 'Copy payment summary'}
          </button>
        </>
      )}

      {settlements.length > 0 && (
        <SectionCard title="Recorded payments">
          <ul className="divide-y divide-stone-100">
            {settlements.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-2 text-sm">
                  <Avatar name={memberName(s.fromMemberId)} size="sm" />
                  <span className="font-medium">{memberName(s.fromMemberId)}</span>
                  <span className="text-stone-400" aria-hidden>
                    →
                  </span>
                  <Avatar name={memberName(s.toMemberId)} size="sm" />
                  <span className="font-medium">{memberName(s.toMemberId)}</span>
                  <span className="text-xs text-stone-400">{s.createdAt.slice(0, 10)}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="font-semibold tabular-nums">
                    {formatCents(s.amountCents, trip.currency)}
                  </span>
                  <Pill tone="emerald">paid</Pill>
                  <button
                    type="button"
                    aria-label="Remove this recorded payment"
                    disabled={unrecord.isPending}
                    onClick={() => {
                      if (window.confirm('Remove this recorded payment?')) unrecord.mutate(s.id);
                    }}
                    className="btn-ghost px-2 text-stone-400 hover:text-red-600"
                  >
                    <Undo2 className="size-4" aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <p className="text-center text-xs text-stone-400">
        Payment links via Stripe arrive in Phase 2 — for now, pay however you like and mark it
        paid here.
      </p>
    </div>
  );
}

/* ---------- Settings ---------- */

function SettingsTab({ trip, expenses }: { trip: Trip; expenses: Expense[] }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState(trip.name);
  const [startDate, setStartDate] = useState(trip.startDate ?? '');
  const [endDate, setEndDate] = useState(trip.endDate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const update = useMutation({
    mutationFn: () =>
      dataService.updateTrip(trip.id, {
        name,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries();
      setError(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    },
    onError: (err) => setError(err instanceof Error ? err.message : String(err)),
  });
  const deleteTrip = useMutation({
    mutationFn: () => dataService.deleteTrip(trip.id),
    onSuccess: () => {
      queryClient.invalidateQueries();
      navigate('/trips');
    },
  });
  const closed = Boolean(trip.closedAt);
  const toggleStatus = useMutation({
    mutationFn: () => dataService.updateTrip(trip.id, { closed: !closed }),
    onSuccess: () => {
      queryClient.invalidateQueries();
      setError(null);
    },
    onError: (err) => setError(err instanceof Error ? err.message : String(err)),
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Trip details">
        <div className="space-y-4">
          <label className="block">
            <span className="label">Trip name</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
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
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="button" onClick={() => update.mutate()} className="btn-primary">
            {saved ? 'Saved' : 'Save changes'}
          </button>

          <div className="border-t border-stone-100 pt-4">
            <p className="text-sm font-semibold text-stone-900">Trip status</p>
            <p className="mt-1 text-xs text-stone-500">
              {closed
                ? `Manually marked completed on ${trip.closedAt!.slice(0, 10)}. Reopen to let the dates decide again.`
                : 'The status follows the trip dates automatically — or end the trip early here.'}
            </p>
            <button
              type="button"
              onClick={() => toggleStatus.mutate()}
              disabled={toggleStatus.isPending}
              className="btn-secondary mt-3"
            >
              {closed ? (
                <>
                  <RotateCcw className="size-4" aria-hidden /> Reopen trip
                </>
              ) : (
                <>
                  <CheckCircle2 className="size-4" aria-hidden /> Mark trip as completed
                </>
              )}
            </button>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Data & danger zone">
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => exportTripCsv(trip, expenses)}
            className="btn-secondary w-full justify-start"
          >
            <Download className="size-4" aria-hidden /> Export this trip as CSV
          </button>
          <div className="rounded-xl border border-red-200 bg-red-50/60 p-4">
            <p className="text-sm font-semibold text-red-800">Delete this trip</p>
            <p className="mt-1 text-xs text-red-700">
              Removes the trip and all {expenses.length} of its expenses from this session.
            </p>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete "${trip.name}" and all its expenses?`))
                  deleteTrip.mutate();
              }}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              <Trash2 className="size-4" aria-hidden /> Delete trip
            </button>
          </div>
          <Pill tone="stone">Demo build — data lives only in this browser session</Pill>
        </div>
      </SectionCard>
    </div>
  );
}
