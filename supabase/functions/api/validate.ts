/**
 * Input validation. Every request body field is checked here before it
 * touches the database; the DB constraints (CHECKs, enums, triggers) remain
 * as the last line of defense, not the first.
 */
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';
import { expenseCategoryEnum, splitMethodEnum } from '../../../db/schema.ts';

export function bad(message: string): never {
  throw new HTTPException(400, { message });
}

export async function readJson(c: Context): Promise<Record<string, unknown>> {
  try {
    const body = await c.req.json();
    if (typeof body !== 'object' || body === null || Array.isArray(body)) bad('Body must be a JSON object');
    return body as Record<string, unknown>;
  } catch (e) {
    if (e instanceof HTTPException) throw e;
    bad('Invalid JSON body');
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CURRENCY_RE = /^[A-Z]{3}$/;

export function requireUuid(value: unknown, field: string): string {
  if (typeof value !== 'string' || !UUID_RE.test(value)) bad(`${field} must be a valid id`);
  return value.toLowerCase();
}

export function requireString(value: unknown, field: string, max = 200): string {
  if (typeof value !== 'string') bad(`${field} is required`);
  const trimmed = value.trim();
  if (!trimmed) bad(`${field} is required`);
  if (trimmed.length > max) bad(`${field} is too long (max ${max} characters)`);
  return trimmed;
}

export function optionalString(value: unknown, field: string, max = 500): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') bad(`${field} must be a string`);
  const trimmed = value.trim();
  if (trimmed.length > max) bad(`${field} is too long (max ${max} characters)`);
  return trimmed || undefined;
}

export function requireIsoDate(value: unknown, field: string): string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value) || Number.isNaN(Date.parse(value))) {
    bad(`${field} must be an ISO date (YYYY-MM-DD)`);
  }
  return value;
}

export function optionalIsoDate(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return requireIsoDate(value, field);
}

/** Sanity ceiling: one hundred million dollars, in cents. */
const MAX_CENTS = 10_000_000_000;

export function requirePositiveCents(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0 || value > MAX_CENTS) {
    bad(`${field} must be a positive integer of cents`);
  }
  return value;
}

/** Positive cents, or null to clear the value. Undefined = not provided. */
export function optionalCentsOrNull(value: unknown, field: string): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return requirePositiveCents(value, field);
}

export function requireCurrency(value: unknown): string {
  if (typeof value !== 'string' || !CURRENCY_RE.test(value)) {
    bad('currency must be a 3-letter ISO 4217 code (e.g. "USD")');
  }
  return value;
}

const CATEGORIES = new Set<string>(expenseCategoryEnum.enumValues);
const SPLIT_METHODS = new Set<string>(splitMethodEnum.enumValues);

export function requireCategory(value: unknown): (typeof expenseCategoryEnum.enumValues)[number] {
  if (typeof value !== 'string' || !CATEGORIES.has(value)) bad('category is not a valid expense category');
  return value as (typeof expenseCategoryEnum.enumValues)[number];
}

export function requireSplitMethod(value: unknown): (typeof splitMethodEnum.enumValues)[number] {
  if (typeof value !== 'string' || !SPLIT_METHODS.has(value)) bad('splitMethod must be equal, percentage or custom');
  return value as (typeof splitMethodEnum.enumValues)[number];
}
