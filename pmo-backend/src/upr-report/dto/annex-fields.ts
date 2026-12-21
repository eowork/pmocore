/**
 * Validation and formatting helpers shared by the UPR format 2 annex DTOs.
 */

export const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Amounts arrive as a JSON number or a numeric string. Both are turned into a string so the
// regexes below check the digits; services store them unchanged (decimal columns).
export const toDecimalString = ({ value }: { value: unknown }) =>
  typeof value === 'number' && Number.isFinite(value)
    ? String(value)
    : trim({ value });

export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
// decimal(15,2): up to 13 digits before the point, up to 2 after, never negative.
export const AMOUNT_REGEX = /^\d{1,13}(\.\d{1,2})?$/;
// decimal(5,2) between 0 and 100.
export const PERCENT_REGEX = /^(100(\.0{1,2})?|\d{1,2}(\.\d{1,2})?)$/;

/**
 * Decimals read from Postgres already have two places ("1500.00"); a value just written
 * through the ORM is still what the client sent ("1500"). Pad it so both look the same.
 * Done on the string, not via Number, so large amounts keep every digit.
 */
export function toFixed2(value?: string | null): string | null {
  if (value === undefined || value === null) return null;
  const [whole, fraction = ''] = String(value).split('.');
  return `${whole}.${fraction.padEnd(2, '0').slice(0, 2)}`;
}

/** Date columns may come back as a Date or a YYYY-MM-DD string; always return the string. */
export function toDateOnly(value?: string | Date | null): string | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}
