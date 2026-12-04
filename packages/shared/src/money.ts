import { z } from 'zod';

export const currencySchema = z.enum(['USD', 'EUR', 'GBP', 'ETB']).default('USD');
export type CurrencyCode = z.infer<typeof currencySchema>;

export interface Money {
  readonly amountCents: number;
  readonly currency: CurrencyCode;
}

/**
 * Formats integer minor units (cents) using Intl.NumberFormat.
 * Never converts to floating point for arithmetic; formatting only.
 */
export function formatMoney(
  amountCents: number,
  currency: CurrencyCode = 'USD',
  locale = 'en-US',
): string {
  if (!Number.isInteger(amountCents)) {
    throw new RangeError(`Money amountCents must be an integer, received ${amountCents}`);
  }
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amountCents / 100);
}

/**
 * Computes percentage discount in integer minor units using half-up rounding.
 */
export function applyPercentageDiscount(
  amountCents: number,
  basisPoints: number,
): number {
  if (!Number.isInteger(amountCents) || amountCents < 0) {
    throw new RangeError('amountCents must be a non-negative integer');
  }
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10000) {
    throw new RangeError('basisPoints must be an integer between 0 and 10000');
  }
  return Math.round((amountCents * basisPoints) / 10000);
}
