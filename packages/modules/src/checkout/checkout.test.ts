import { describe, expect, it } from 'vitest';
import { AppError } from '@shopwave/shared';
import { shippingAddressSchema, startCheckoutSchema } from './types.js';
import { verifyAndHandleStripeWebhook } from '../payments/index.js';

describe('checkout validation schemas', () => {
  it('normalizes 2-letter ISO country code and validates address', () => {
    const parsed = shippingAddressSchema.parse({
      fullName: 'Maya Lin',
      line1: '100 Studio Way',
      city: 'Seattle',
      postalCode: '98101',
      country: 'us',
    });
    expect(parsed.country).toBe('US');

    expect(() =>
      startCheckoutSchema.parse({
        email: 'bad-email',
        shippingAddress: parsed,
        idempotencyKey: 'short',
      }),
    ).toThrow();
  });
});

describe('stripe webhook signature guard', () => {
  it('rejects requests without configured secret or signature', async () => {
    await expect(
      verifyAndHandleStripeWebhook({
        rawBody: '{}',
        signature: null,
      }),
    ).rejects.toThrow(AppError);
  });
});
