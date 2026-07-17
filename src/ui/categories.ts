import type { ExpenseCategory } from '../domain/types';

export interface CategoryMeta {
  id: ExpenseCategory;
  label: string;
  emoji: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'lodging', label: 'Lodging', emoji: '🏨' },
  { id: 'food', label: 'Food & drinks', emoji: '🍔' },
  { id: 'transport', label: 'Transport', emoji: '🚐' },
  { id: 'activities', label: 'Activities', emoji: '⚾' },
  { id: 'equipment', label: 'Equipment', emoji: '🧢' },
  { id: 'fees', label: 'Fees & entry', emoji: '🎟️' },
  { id: 'other', label: 'Other', emoji: '📦' },
];

export function categoryMeta(id: ExpenseCategory): CategoryMeta {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}
