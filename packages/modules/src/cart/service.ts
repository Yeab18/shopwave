import { prisma } from '@shopwave/db';
import { AppError, type CurrencyCode } from '@shopwave/shared';
import { availableStock } from '../inventory/index.js';
import { calculateCartQuote, type QuoteDiscountInput } from '../pricing/index.js';
import {
  deleteExpiredCarts,
  findActiveVariantForCart,
  findCartByActor,
  findCartItemOwned,
  findDiscountByCode,
  getOrCreateCart,
  mergeGuestCartIntoUserCart,
  moveCartLineToWishlistTx,
  upsertCartLine,
  type LoadedCart,
} from './repository.js';
import { resolveCappedQuantity } from './rules.js';
import {
  addCartItemSchema,
  applyCartDiscountSchema,
  MAX_LINE_QUANTITY,
  updateCartItemSchema,
  type CartActor,
  type CartDto,
  type CartLineDto,
} from './types.js';

function validateDiscountRecord(
  discount: NonNullable<Awaited<ReturnType<typeof findDiscountByCode>>>,
  subtotalCents: number,
): string | null {
  const now = new Date();
  if (!discount.isActive) return 'Discount code is inactive';
  if (discount.startsAt && discount.startsAt > now) {
    return 'Discount code is not yet active';
  }
  if (discount.endsAt && discount.endsAt < now) {
    return 'Discount code has expired';
  }
  if (discount.maxUses !== null && discount.usedCount >= discount.maxUses) {
    return 'Discount code usage limit reached';
  }
  if (subtotalCents < discount.minSubtotalCents) {
    return 'Order subtotal does not meet minimum for this discount';
  }
  return null;
}

async function hydrateCartDto(cart: LoadedCart | null): Promise<CartDto> {
  if (!cart || cart.items.length === 0) {
    const emptyTotals = calculateCartQuote({ lines: [], currency: 'USD' });
    return {
      id: cart?.id ?? null,
      currency: cart?.currency ?? 'USD',
      discountCode: cart?.discountCode ?? null,
      discountError: null,
      itemCount: 0,
      lines: [],
      totals: emptyTotals,
      freeShippingRemainingCents: emptyTotals.freeShippingThresholdCents,
      hasBlockingIssues: false,
    };
  }

  const lines: CartLineDto[] = cart.items.map((item) => {
    const onHand = item.variant.inventoryItem?.onHand ?? 0;
    const reserved = item.variant.inventoryItem?.reserved ?? 0;
    const lowThreshold = item.variant.inventoryItem?.lowStockThreshold ?? 5;
    const avail = availableStock(onHand, reserved);
    const outOfStock = !item.variant.isActive || avail <= 0;
    const quantityReduced = !outOfStock && item.quantity > avail;
    const effectiveQty = outOfStock ? item.quantity : Math.min(item.quantity, avail);
    const currentPrice = item.variant.priceCents;

    return {
      id: item.id,
      variantId: item.variantId,
      productId: item.variant.productId,
      productSlug: item.variant.product.slug,
      productTitle: item.variant.product.title,
      brand: item.variant.product.brand,
      variantTitle: item.variant.title,
      sku: item.variant.sku,
      imageUrl: item.variant.product.images[0]?.url ?? null,
      quantity: item.quantity,
      unitPriceSnapshotCents: item.unitPriceSnapshotCents,
      currentUnitPriceCents: currentPrice,
      lineTotalCents: currentPrice * effectiveQty,
      currency: item.variant.currency,
      availableStock: avail,
      lowStock: !outOfStock && avail <= lowThreshold,
      quantityReduced,
      outOfStock,
      priceChanged: item.unitPriceSnapshotCents !== currentPrice,
    };
  });

  const subtotalOnlyQuote = calculateCartQuote({
    lines: lines
      .filter((l) => !l.outOfStock)
      .map((l) => ({
        unitPriceCents: l.currentUnitPriceCents,
        quantity: Math.min(l.quantity, l.availableStock),
      })),
    currency: (cart.currency as CurrencyCode) ?? 'USD',
  });

  let discountInput: QuoteDiscountInput | null = null;
  let discountError: string | null = null;

  if (cart.discountCode) {
    const discount = await findDiscountByCode(cart.discountCode);
    if (!discount) {
      discountError = 'Discount code not found';
    } else {
      const invalidReason = validateDiscountRecord(
        discount,
        subtotalOnlyQuote.subtotalCents,
      );
      if (invalidReason) {
        discountError = invalidReason;
      } else {
        discountInput = {
          type: discount.type,
          value: discount.value,
          minSubtotalCents: discount.minSubtotalCents,
        };
      }
    }
  }

  const totals = calculateCartQuote({
    lines: lines
      .filter((l) => !l.outOfStock)
      .map((l) => ({
        unitPriceCents: l.currentUnitPriceCents,
        quantity: Math.min(l.quantity, l.availableStock),
      })),
    currency: (cart.currency as CurrencyCode) ?? 'USD',
    discount: discountInput,
  });

  const discountedSubtotal = totals.subtotalCents - totals.discountCents;
  const freeShippingRemainingCents = Math.max(
    0,
    totals.freeShippingThresholdCents - discountedSubtotal,
  );

  return {
    id: cart.id,
    currency: cart.currency,
    discountCode: cart.discountCode,
    discountError,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    lines,
    totals,
    freeShippingRemainingCents,
    hasBlockingIssues: lines.some((l) => l.outOfStock || l.quantityReduced),
  };
}

export async function getCart(actor: CartActor): Promise<CartDto> {
  const cart = await findCartByActor(actor);
  return hydrateCartDto(cart);
}

export async function addCartItem(
  actor: CartActor,
  rawInput: { variantId: string; quantity?: number },
): Promise<CartDto> {
  const parsed = addCartItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid cart item request',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const { variantId, quantity } = parsed.data;
  const [{ variant, available }, cart] = await Promise.all([
    findActiveVariantForCart(variantId),
    getOrCreateCart(actor),
  ]);

  if (available <= 0) {
    throw new AppError(
      'INSUFFICIENT_STOCK',
      'Selected variant is currently out of stock',
      409,
    );
  }

  const existing = cart.items.find((i) => i.variantId === variantId);
  const desired = (existing?.quantity ?? 0) + quantity;
  const capped = resolveCappedQuantity(desired, available, MAX_LINE_QUANTITY);
  if (capped.quantity <= 0) {
    throw new AppError(
      'INSUFFICIENT_STOCK',
      'Insufficient stock available for this variant',
      409,
    );
  }

  await upsertCartLine({
    cartId: cart.id,
    variantId,
    quantity: capped.quantity,
    unitPriceSnapshotCents: variant.priceCents,
  });

  return getCart(actor);
}

export async function updateCartItemQuantity(
  actor: CartActor,
  itemId: string,
  rawInput: { quantity: number },
): Promise<CartDto> {
  const parsed = updateCartItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid quantity value',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const cart = await findCartByActor(actor);
  if (!cart) {
    throw new AppError('NOT_FOUND', 'Cart was not found', 404);
  }

  const item = await findCartItemOwned(itemId, cart.id);

  if (parsed.data.quantity === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    return getCart(actor);
  }

  const avail = availableStock(
    item.variant.inventoryItem?.onHand ?? 0,
    item.variant.inventoryItem?.reserved ?? 0,
  );
  if (avail <= 0) {
    throw new AppError(
      'INSUFFICIENT_STOCK',
      'Item is out of stock; remove it or move to wishlist',
      409,
    );
  }

  const capped = resolveCappedQuantity(
    parsed.data.quantity,
    avail,
    MAX_LINE_QUANTITY,
  );

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity: capped.quantity },
  });

  return getCart(actor);
}

export async function removeCartItem(
  actor: CartActor,
  itemId: string,
): Promise<CartDto> {
  const cart = await findCartByActor(actor);
  if (!cart) {
    throw new AppError('NOT_FOUND', 'Cart was not found', 404);
  }
  const item = await findCartItemOwned(itemId, cart.id);
  await prisma.cartItem.delete({ where: { id: item.id } });
  return getCart(actor);
}

export async function moveCartItemToWishlist(
  actor: CartActor,
  itemId: string,
): Promise<CartDto> {
  if (!actor.userId) {
    throw new AppError(
      'UNAUTHORIZED',
      'Sign in to save items to your wishlist',
      401,
    );
  }

  const cart = await findCartByActor(actor);
  if (!cart) {
    throw new AppError('NOT_FOUND', 'Cart was not found', 404);
  }

  const item = await findCartItemOwned(itemId, cart.id);
  await moveCartLineToWishlistTx({
    userId: actor.userId,
    cartItemId: item.id,
    productId: item.variant.productId,
    variantId: item.variantId,
    priceAtAddCents: item.variant.priceCents,
  });

  return getCart(actor);
}

export async function applyCartDiscount(
  actor: CartActor,
  rawInput: { code: string },
): Promise<CartDto> {
  const parsed = applyCartDiscountSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError('BAD_REQUEST', 'Invalid discount code format', 400);
  }

  const cart = await getOrCreateCart(actor);
  const currentDto = await hydrateCartDto(cart);
  const discount = await findDiscountByCode(parsed.data.code);

  if (!discount) {
    throw new AppError('NOT_FOUND', 'Discount code does not exist', 404);
  }

  const reason = validateDiscountRecord(
    discount,
    currentDto.totals.subtotalCents,
  );
  if (reason) {
    throw new AppError('BAD_REQUEST', reason, 400);
  }

  await prisma.cart.update({
    where: { id: cart.id },
    data: { discountCode: discount.code },
  });

  return getCart(actor);
}

export async function clearCartDiscount(actor: CartActor): Promise<CartDto> {
  const cart = await findCartByActor(actor);
  if (cart) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { discountCode: null },
    });
  }
  return getCart(actor);
}

export async function mergeAnonymousCartToUser(
  anonymousToken: string,
  userId: string,
): Promise<void> {
  if (!anonymousToken) return;
  await mergeGuestCartIntoUserCart(anonymousToken, userId);
}

export async function purgeExpiredCarts(now?: Date): Promise<number> {
  return deleteExpiredCarts(now);
}
