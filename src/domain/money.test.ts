import { describe, expect, it } from 'vitest';
import { formatCents, parseAmountToCents } from './money';

describe('formatCents', () => {
  it('formats whole and fractional amounts', () => {
    expect(formatCents(1234, 'USD', 'en-US')).toBe('$12.34');
    expect(formatCents(100, 'USD', 'en-US')).toBe('$1.00');
    expect(formatCents(0, 'USD', 'en-US')).toBe('$0.00');
  });

  it('respects the currency code', () => {
    expect(formatCents(1234, 'EUR', 'en-US')).toBe('€12.34');
  });
});

describe('parseAmountToCents', () => {
  it('parses valid amounts', () => {
    expect(parseAmountToCents('12.34')).toBe(1234);
    expect(parseAmountToCents('12')).toBe(1200);
    expect(parseAmountToCents('12.3')).toBe(1230);
    expect(parseAmountToCents('0.5')).toBe(50);
    expect(parseAmountToCents('0')).toBe(0);
    expect(parseAmountToCents('1,234.56')).toBe(123456);
    expect(parseAmountToCents('  7.25  ')).toBe(725);
  });

  it('rejects invalid input', () => {
    expect(parseAmountToCents('')).toBeNull();
    expect(parseAmountToCents('abc')).toBeNull();
    expect(parseAmountToCents('-5')).toBeNull();
    expect(parseAmountToCents('12.345')).toBeNull();
    expect(parseAmountToCents('12.')).toBeNull();
    expect(parseAmountToCents('$12')).toBeNull();
  });

  it('avoids float rounding errors', () => {
    // 19.99 * 100 === 1998.9999999999998 with float math
    expect(parseAmountToCents('19.99')).toBe(1999);
    expect(parseAmountToCents('0.29')).toBe(29);
  });
});
