import { AppError } from '@shopwave/shared';
import type { OrderStatus } from '@shopwave/db';

const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['processing', 'cancelled', 'refunded'],
  processing: ['shipped', 'cancelled', 'refunded'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Validates an order lifecycle state transition.
 * Throws INVALID_STATE_TRANSITION if the transition violates the state machine.
 */
export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransitionOrder(from, to)) {
    throw new AppError(
      'INVALID_STATE_TRANSITION',
      `Cannot transition order from '${from}' to '${to}'`,
      409,
      { from, to },
    );
  }
}
