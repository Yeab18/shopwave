import { applyPercentageDiscount, type CurrencyCode } from '@shopwave/shared';

export interface QuoteLineInput {
  unitPriceCents: number;
  quantity: number;
}

export interface QuoteDiscountInput {
  type: 'percentage' | 'fixed_amount';
  value: number;
  minSubtotalCents: number;
}

export interface QuoteResult {
  currency: CurrencyCode;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  freeShippingThresholdCents: number;
}

const FREE_SHIPPING_THRESHOLD_CENTS = 15000; // $150.00
const STANDARD_SHIPPING_CENTS = 1200; // $12.00
const DEFAULT_TAX_BASIS_POINTS = 800; // 8.00%

/**
 * Computes deterministic minor-unit quote totals (subtotal, discount, shipping, tax, total).
 */
export function calculateCartQuote(params: {
  lines: readonly QuoteLineInput[];
  currency?: CurrencyCode;
  discount?: QuoteDiscountInput | null;
  taxBasisPoints?: number;
}): QuoteResult {
  const currency = params.currency ?? 'USD';
  const taxBasisPoints = params.taxBasisPoints ?? DEFAULT_TAX_BASIS_POINTS;

  const subtotalCents = params.lines.reduce((sum, line) => {
    if (!Number.isInteger(line.unitPriceCents) || line.unitPriceCents < 0) {
      throw new RangeError('unitPriceCents must be a non-negative integer');
    }
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new RangeError('quantity must be a positive integer');
    }
    return sum + line.unitPriceCents * line.quantity;
  }, 0);

  let discountCents = 0;
  if (params.discount && subtotalCents >= params.discount.minSubtotalCents) {
    discountCents =
      params.discount.type === 'percentage'
        ? applyPercentageDiscount(subtotalCents, params.discount.value)
        : Math.min(subtotalCents, params.discount.value);
  }

  const discountedSubtotal = subtotalCents - discountCents;
  const shippingCents =
    subtotalCents === 0 || discountedSubtotal >= FREE_SHIPPING_THRESHOLD_CENTS
      ? 0
      : STANDARD_SHIPPING_CENTS;
  const taxCents = applyPercentageDiscount(discountedSubtotal, taxBasisPoints);
  const totalCents = discountedSubtotal + shippingCents + taxCents;

  return {
    currency,
    subtotalCents,
    discountCents,
    shippingCents,
    taxCents,
    totalCents,
    freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS,
  };
}
