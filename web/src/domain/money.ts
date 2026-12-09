/** All money is held as integer euro cents to avoid floating-point rounding errors. */
export type Cents = number;

export const CURRENCY = 'EUR';

const EUR = new Intl.NumberFormat('en-IE', { style: 'currency', currency: CURRENCY });

export function formatEur(cents: Cents): string {
  assertCents(cents);
  return EUR.format(cents / 100);
}

export function assertCents(value: number): asserts value is Cents {
  if (!Number.isSafeInteger(value)) throw new Error(`Money must be integer cents, got ${value}`);
}
