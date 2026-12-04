import { describe, expect, it } from 'vitest';
import { applyPercentageDiscount, formatMoney } from './money.js';

describe('money utilities', () => {
  it('formats integer minor units into currency strings', () => {
    expect(formatMoney(19900, 'USD')).toBe('$199.00');
    expect(formatMoney(0, 'USD')).toBe('$0.00');
  });

  it('rejects non-integer minor units', () => {
    expect(() => formatMoney(19.99, 'USD')).toThrow(RangeError);
  });

  it('calculates basis-point discounts deterministically', () => {
    // 15% (1500 bps) off $199.00 (19900 cents) = 2985 cents
    expect(applyPercentageDiscount(19900, 1500)).toBe(2985);
  });
});
