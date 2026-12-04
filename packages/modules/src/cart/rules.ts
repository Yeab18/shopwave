import { MAX_LINE_QUANTITY } from './types.js';

/**
 * Computes the effective line quantity capped at both available stock and MAX_LINE_QUANTITY.
 */
export function resolveCappedQuantity(
  requestedQty: number,
  availableStock: number,
  maxPerLine = MAX_LINE_QUANTITY,
): { quantity: number; quantityReduced: boolean } {
  const maxAllowed = Math.max(0, Math.min(availableStock, maxPerLine));
  if (maxAllowed === 0) {
    return { quantity: 0, quantityReduced: requestedQty > 0 };
  }
  const capped = Math.min(requestedQty, maxAllowed);
  return {
    quantity: capped,
    quantityReduced: capped < requestedQty,
  };
}

/**
 * Computes merged cart item quantities during guest-to-user login merge (CRT-8).
 */
export function computeMergedQuantity(
  existingUserQty: number,
  guestQty: number,
  availableStock: number,
  maxPerLine = MAX_LINE_QUANTITY,
): number {
  const combined = existingUserQty + guestQty;
  const maxAllowed = Math.max(0, Math.min(availableStock, maxPerLine));
  if (maxAllowed === 0) {
    return Math.max(existingUserQty, 1);
  }
  return Math.min(combined, maxAllowed);
}
