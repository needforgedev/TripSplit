/** Format integer cents as a localized currency string. */
export function formatCents(amountCents: number, currency: string, locale?: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amountCents / 100);
}

/**
 * Parse user input like "12", "12.5", "1,234.56" into integer cents.
 * Returns null for anything invalid (negative, >2 decimals, non-numeric).
 */
export function parseAmountToCents(input: string): number | null {
  const normalized = input.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, frac = ''] = normalized.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0') || '0');
}
