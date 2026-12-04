import { describe, expect, it } from 'vitest';
import { AppError } from '@shopwave/shared';
import { assertOrderTransition, canTransitionOrder } from './state-machine.js';

describe('order state machine', () => {
  it('allows valid lifecycle transitions', () => {
    expect(canTransitionOrder('pending', 'paid')).toBe(true);
    expect(canTransitionOrder('paid', 'processing')).toBe(true);
    expect(canTransitionOrder('processing', 'shipped')).toBe(true);
    expect(canTransitionOrder('shipped', 'delivered')).toBe(true);
    expect(canTransitionOrder('delivered', 'refunded')).toBe(true);
  });

  it('rejects invalid transitions with AppError', () => {
    expect(canTransitionOrder('pending', 'shipped')).toBe(false);
    expect(canTransitionOrder('cancelled', 'paid')).toBe(false);
    expect(() => assertOrderTransition('cancelled', 'paid')).toThrow(AppError);
  });
});
