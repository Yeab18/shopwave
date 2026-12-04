import { describe, expect, it } from 'vitest';
import { computeMergedQuantity, resolveCappedQuantity } from './rules.js';

describe('cart quantity & merge rules', () => {
  it('caps requested quantity at available stock or MAX_LINE_QUANTITY', () => {
    expect(resolveCappedQuantity(3, 12, 10)).toEqual({
      quantity: 3,
      quantityReduced: false,
    });
    expect(resolveCappedQuantity(8, 5, 10)).toEqual({
      quantity: 5,
      quantityReduced: true,
    });
    expect(resolveCappedQuantity(15, 30, 10)).toEqual({
      quantity: 10,
      quantityReduced: true,
    });
    expect(resolveCappedQuantity(2, 0, 10)).toEqual({
      quantity: 0,
      quantityReduced: true,
    });
  });

  it('merges guest and user quantities capped at stock and per-line limit', () => {
    // User has 3, guest has 4, stock is 6 => capped at 6
    expect(computeMergedQuantity(3, 4, 6, 10)).toBe(6);
    // User has 6, guest has 7, stock is 20 => capped at 10
    expect(computeMergedQuantity(6, 7, 20, 10)).toBe(10);
    // Normal sum below limits
    expect(computeMergedQuantity(2, 3, 15, 10)).toBe(5);
  });
});
