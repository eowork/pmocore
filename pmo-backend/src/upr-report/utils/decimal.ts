/**
 * Exact arithmetic for decimal(15,2) amounts, done in integer cents with BigInt so large
 * amounts never lose digits to floating point. Inputs are the strings Postgres returns or
 * the client sent ("1500", "1500.5", "1500.50").
 */

/** "1500.5" -> 150050n. */
export function toCents(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0').slice(0, 2));
}

/** 150050n -> "1500.50". */
export function fromCents(cents: bigint): string {
  const sign = cents < 0n ? '-' : '';
  const abs = cents < 0n ? -cents : cents;
  return `${sign}${abs / 100n}.${(abs % 100n).toString().padStart(2, '0')}`;
}

/** Sum of the amounts that are present; null when none are. */
export function sumAmounts(
  values: (string | null | undefined)[],
): string | null {
  const present = values.filter((v): v is string => v != null);
  if (present.length === 0) return null;
  return fromCents(present.reduce((total, v) => total + toCents(v), 0n));
}

/**
 * part / whole as a percentage with 2 decimals, rounded half up ("78.40"). Null when
 * either is missing or whole is 0.
 */
export function percentOf(
  part: string | null | undefined,
  whole: string | null | undefined,
): string | null {
  if (part == null || whole == null) return null;
  const p = toCents(part);
  const w = toCents(whole);
  if (w === 0n) return null;
  // Percent in hundredths: p / w * 100 * 100, rounded half up.
  const hundredths = (p * 10000n * 2n + w) / (2n * w);
  return fromCents(hundredths);
}
