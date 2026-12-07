import { z } from 'zod';
import type { QuoteResult } from '../pricing/index.js';

export const MAX_LINE_QUANTITY = 10;
export const ANON_CART_TTL_DAYS = 30;
export const USER_CART_TTL_DAYS = 90;

export interface CartActor {
  userId?: string | null;
  anonymousToken?: string | null;
}

export const addCartItemSchema = z.object({
  variantId: z.string().uuid('Invalid variantId'),
  quantity: z.coerce.number().int().min(1).max(MAX_LINE_QUANTITY).default(1),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(99),
});

export const applyCartDiscountSchema = z.object({
  code: z.string().trim().min(1).max(40).transform((s) => s.toUpperCase()),
});

export interface CartLineDto {
  id: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  brand: string;
  variantTitle: string;
  sku: string;
  imageUrl: string | null;
  quantity: number;
  unitPriceSnapshotCents: number;
  currentUnitPriceCents: number;
  lineTotalCents: number;
  currency: string;
  availableStock: number;
  lowStock: boolean;
  quantityReduced: boolean;
  outOfStock: boolean;
  priceChanged: boolean;
}

export interface CartDto {
  id: string | null;
  currency: string;
  discountCode: string | null;
  discountError: string | null;
  itemCount: number;
  lines: CartLineDto[];
  totals: QuoteResult;
  freeShippingRemainingCents: number;
  hasBlockingIssues: boolean;
}
