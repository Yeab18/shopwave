import { z } from 'zod';

export const RESERVATION_TTL_MINUTES = 15;

export const shippingAddressSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  line1: z.string().trim().min(3, 'Address line 1 is required').max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, 'City is required').max(100),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().min(2, 'Postal code is required').max(30),
  country: z
    .string()
    .trim()
    .length(2, 'Country must be a 2-letter ISO code')
    .transform((c) => c.toUpperCase()),
  phone: z.string().trim().max(40).optional(),
});

export const startCheckoutSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  shippingAddress: shippingAddressSchema,
  discountCode: z.string().trim().max(40).optional(),
  idempotencyKey: z.string().trim().min(8).max(128),
});

export const quoteCheckoutSchema = z.object({
  discountCode: z.string().trim().max(40).nullable().optional(),
});

export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;
export type StartCheckoutInput = z.infer<typeof startCheckoutSchema>;

export interface CheckoutSessionDto {
  id: string;
  status: string;
  email: string;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  shippingCents: number;
  totalCents: number;
  discountCode: string | null;
  shippingAddress: ShippingAddressInput;
  lineSnapshots: Array<{
    variantId: string;
    titleSnapshot: string;
    skuSnapshot: string;
    unitPriceCents: number;
    quantity: number;
  }>;
  stripePaymentIntentId: string | null;
  expiresAt: string;
  orderId?: string | null;
}
