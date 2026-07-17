import type { Expense, Trip } from '../domain/types';
import type { TripBundle } from './derive';

function download(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function toCsv(rows: (string | number)[][]): string {
  return rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

const safe = (name: string) => name.replace(/[^\w-]+/g, '_');

export function exportTripCsv(trip: Trip, expenses: Expense[]): void {
  const memberName = new Map(trip.members.map((m) => [m.id, m.name]));
  const header = [
    'Date',
    'Description',
    'Category',
    'Paid by',
    'Amount',
    ...trip.members.map((m) => `${m.name} share`),
  ];
  const rows = expenses.map((e) => [
    e.date,
    e.description,
    e.category,
    memberName.get(e.paidBy) ?? 'Unknown',
    (e.amountCents / 100).toFixed(2),
    ...trip.members.map((m) =>
      ((e.splits.find((s) => s.memberId === m.id)?.amountCents ?? 0) / 100).toFixed(2),
    ),
  ]);
  download(`${safe(trip.name)}.csv`, toCsv([header, ...rows]));
}

export function exportSeasonCsv(bundles: TripBundle[]): void {
  const header = ['Trip', 'Date', 'Description', 'Category', 'Paid by', 'Amount', 'Currency'];
  const rows = bundles.flatMap(({ trip, expenses }) => {
    const memberName = new Map(trip.members.map((m) => [m.id, m.name]));
    return expenses.map((e) => [
      trip.name,
      e.date,
      e.description,
      e.category,
      memberName.get(e.paidBy) ?? 'Unknown',
      (e.amountCents / 100).toFixed(2),
      trip.currency,
    ]);
  });
  download('tripsplit-season.csv', toCsv([header, ...rows]));
}
