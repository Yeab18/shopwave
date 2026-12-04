import { describe, expect, it } from 'vitest';
import { calculateCartQuote } from './quote.js';

describe('calculateCartQuote', () => {
  it('computes subtotal, discount, free shipping, and tax in minor units', () => {
    const quote = calculateCartQuote({
      lines: [{ unitPriceCents: 20000, quantity: 1 }],
      discount: { type: 'percentage', value: 1000, minSubtotalCents: 5000 },
    });

    expect(quote.subtotalCents).toBe(20000);
    expect(quote.discountCents).toBe(2000);
    expect(quote.shippingCents).toBe(0); // 18000 >= 15000 threshold
    expect(quote.taxCents).toBe(1440); // 8% of 18000
    expect(quote.totalCents).toBe(19440);
  });

  it('charges standard shipping below free-shipping threshold', () => {
    const quote = calculateCartQuote({
      lines: [{ unitPriceCents: 5800, quantity: 1 }],
    });

    expect(quote.shippingCents).toBe(1200);
    expect(quote.taxCents).toBe(464);
    expect(quote.totalCents).toBe(7464);
  });
});
