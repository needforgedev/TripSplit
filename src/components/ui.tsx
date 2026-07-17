import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { formatCents } from '../domain/money';
import type { Member } from '../domain/types';
import type { TripStatus } from '../lib/derive';

/* ---------- animation ---------- */

export function useCountUp(target: number, duration = 650): number {
  const [value, setValue] = useState(target);
  const fromRef = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

/* ---------- stat cards ---------- */

export function StatCard({
  label,
  cents,
  currency,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  cents?: number;
  currency?: string;
  value?: string;
  sub?: string;
  icon?: LucideIcon;
}) {
  const animated = useCountUp(cents ?? 0);
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-stone-500">{label}</p>
        {Icon && <Icon className="size-4 text-stone-400" aria-hidden />}
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
        {cents !== undefined && currency !== undefined ? formatCents(animated, currency) : value}
      </p>
      {sub && <p className="mt-1 text-xs text-stone-500">{sub}</p>}
    </div>
  );
}

/* ---------- empty state ---------- */

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  secondary,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: { to: string; label: string };
  secondary?: { to: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-16 items-center justify-center rounded-3xl bg-blue-50">
        <Icon className="size-7 text-blue-700" aria-hidden />
      </span>
      <div>
        <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">{body}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {action && (
          <Link to={action.to} className="btn-primary">
            {action.label}
          </Link>
        )}
        {secondary && (
          <Link to={secondary.to} className="btn-secondary">
            {secondary.label}
          </Link>
        )}
      </div>
    </div>
  );
}

/* ---------- pills & badges ---------- */

const STATUS_STYLES: Record<TripStatus, { label: string; className: string }> = {
  upcoming: { label: 'Upcoming', className: 'bg-blue-50 text-blue-700' },
  active: { label: 'In progress', className: 'bg-emerald-50 text-emerald-700' },
  past: { label: 'Completed', className: 'bg-stone-100 text-stone-600' },
  unscheduled: { label: 'No dates', className: 'bg-stone-100 text-stone-500' },
};

export function StatusPill({ status }: { status: TripStatus }) {
  const s = STATUS_STYLES[status];
  return <span className={`pill ${s.className}`}>{s.label}</span>;
}

export function Pill({
  tone,
  children,
}: {
  tone: 'blue' | 'emerald' | 'amber' | 'red' | 'stone';
  children: ReactNode;
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    stone: 'bg-stone-100 text-stone-600',
  } as const;
  return <span className={`pill ${tones[tone]}`}>{children}</span>;
}

/* ---------- avatars ---------- */

const AVATAR_TONES = [
  'bg-blue-100 text-blue-800',
  'bg-emerald-100 text-emerald-800',
  'bg-amber-100 text-amber-800',
  'bg-violet-100 text-violet-800',
  'bg-rose-100 text-rose-800',
  'bg-cyan-100 text-cyan-800',
];

function hashName(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const sizes = { sm: 'size-6 text-[10px]', md: 'size-8 text-xs', lg: 'size-11 text-sm' };
  return (
    <span
      title={name}
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${sizes[size]} ${AVATAR_TONES[hashName(name) % AVATAR_TONES.length]}`}
    >
      {initials || '?'}
    </span>
  );
}

export function AvatarGroup({ members, max = 5 }: { members: Member[]; max?: number }) {
  const shown = members.slice(0, max);
  const extra = members.length - shown.length;
  return (
    <span className="flex -space-x-1.5">
      {shown.map((m) => (
        <span key={m.id} className="rounded-full ring-2 ring-white">
          <Avatar name={m.name} size="sm" />
        </span>
      ))}
      {extra > 0 && (
        <span className="flex size-6 items-center justify-center rounded-full bg-stone-200 text-[10px] font-bold text-stone-600 ring-2 ring-white">
          +{extra}
        </span>
      )}
    </span>
  );
}

/* ---------- progress ---------- */

export function MeterBar({
  pct,
  tone = 'blue',
  className = '',
}: {
  pct: number;
  tone?: 'blue' | 'emerald' | 'amber' | 'red';
  className?: string;
}) {
  const tones = {
    blue: 'bg-blue-600',
    emerald: 'bg-emerald-600',
    amber: 'bg-amber-500',
    red: 'bg-red-600',
  } as const;
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-stone-100 ${className}`}>
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${tones[tone]}`}
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </div>
  );
}

export function BudgetRing({
  spentCents,
  budgetCents,
  currency,
}: {
  spentCents: number;
  budgetCents: number;
  currency: string;
}) {
  const pct = budgetCents > 0 ? Math.min(1, spentCents / budgetCents) : 0;
  const over = spentCents > budgetCents;
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Budget used">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#f5f5f4" strokeWidth="12" />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={over ? '#dc2626' : '#1d4ed8'}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          transform="rotate(-90 70 70)"
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute text-center">
        <p className={`text-xl font-bold ${over ? 'text-red-600' : 'text-stone-900'}`}>
          {Math.round((spentCents / budgetCents) * 100)}%
        </p>
        <p className="text-[11px] text-stone-500">of {formatCents(budgetCents, currency)}</p>
      </div>
    </div>
  );
}

/* ---------- section wrapper ---------- */

export function SectionCard({
  title,
  action,
  children,
  className = '',
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card p-6 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-stone-900">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/* ---------- money with sign ---------- */

export function NetAmount({ netCents, currency }: { netCents: number; currency: string }) {
  if (netCents === 0) return <span className="text-sm font-semibold text-stone-400">settled</span>;
  const positive = netCents > 0;
  return (
    <span
      className={`text-sm font-semibold tabular-nums ${positive ? 'text-blue-700' : 'text-red-600'}`}
    >
      {positive ? 'gets back ' : 'owes '}
      {formatCents(Math.abs(netCents), currency)}
    </span>
  );
}
