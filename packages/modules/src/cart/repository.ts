import { prisma, ProductStatus } from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import { availableStock } from '../inventory/index.js';
import { computeMergedQuantity } from './rules.js';
import {
  ANON_CART_TTL_DAYS,
  USER_CART_TTL_DAYS,
  type CartActor,
} from './types.js';

function computeCartExpiry(isUserCart: boolean): Date {
  const days = isUserCart ? USER_CART_TTL_DAYS : ANON_CART_TTL_DAYS;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

const cartInclude = {
  items: {
    orderBy: { addedAt: 'asc' as const },
    include: {
      variant: {
        include: {
          inventoryItem: true,
          product: {
            include: {
              images: { orderBy: { sortOrder: 'asc' as const }, take: 1 },
            },
          },
        },
      },
    },
  },
} as const;

export type LoadedCart = NonNullable<
  Awaited<ReturnType<typeof findCartByActor>>
>;

export async function findCartByActor(actor: CartActor) {
  if (actor.userId) {
    return prisma.cart.findUnique({
      where: { userId: actor.userId },
      include: cartInclude,
    });
  }
  if (actor.anonymousToken) {
    return prisma.cart.findUnique({
      where: { anonymousToken: actor.anonymousToken },
      include: cartInclude,
    });
  }
  return null;
}

export async function getOrCreateCart(actor: CartActor) {
  if (actor.userId) {
    return prisma.cart.upsert({
      where: { userId: actor.userId },
      update: { expiresAt: computeCartExpiry(true) },
      create: {
        userId: actor.userId,
        expiresAt: computeCartExpiry(true),
      },
      include: cartInclude,
    });
  }
  if (actor.anonymousToken) {
    return prisma.cart.upsert({
      where: { anonymousToken: actor.anonymousToken },
      update: { expiresAt: computeCartExpiry(false) },
      create: {
        anonymousToken: actor.anonymousToken,
        expiresAt: computeCartExpiry(false),
      },
      include: cartInclude,
    });
  }
  throw new AppError(
    'BAD_REQUEST',
    'Cart session or user authentication is required',
    400,
  );
}

export async function findActiveVariantForCart(variantId: string) {
  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    include: {
      inventoryItem: true,
      product: {
        select: { status: true, deletedAt: true },
      },
    },
  });

  if (
    !variant ||
    !variant.isActive ||
    variant.product.status !== ProductStatus.published ||
    variant.product.deletedAt !== null
  ) {
    throw new AppError('NOT_FOUND', 'Product variant is not available', 404);
  }

  const onHand = variant.inventoryItem?.onHand ?? 0;
  const reserved = variant.inventoryItem?.reserved ?? 0;

  return {
    variant,
    available: availableStock(onHand, reserved),
  };
}

export async function upsertCartLine(params: {
  cartId: string;
  variantId: string;
  quantity: number;
  unitPriceSnapshotCents: number;
}) {
  return prisma.cartItem.upsert({
    where: {
      cartId_variantId: {
        cartId: params.cartId,
        variantId: params.variantId,
      },
    },
    update: {
      quantity: params.quantity,
      unitPriceSnapshotCents: params.unitPriceSnapshotCents,
    },
    create: {
      cartId: params.cartId,
      variantId: params.variantId,
      quantity: params.quantity,
      unitPriceSnapshotCents: params.unitPriceSnapshotCents,
    },
  });
}

export async function findCartItemOwned(itemId: string, cartId: string) {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cartId },
    include: {
      variant: {
        include: {
          inventoryItem: true,
          product: { select: { id: true, status: true, deletedAt: true } },
        },
      },
    },
  });
  if (!item) {
    throw new AppError('NOT_FOUND', 'Cart item was not found', 404);
  }
  return item;
}

export async function findDiscountByCode(code: string) {
  return prisma.discount.findUnique({
    where: { code: code.toUpperCase() },
  });
}

export async function mergeGuestCartIntoUserCart(
  anonymousToken: string,
  userId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const guestCart = await tx.cart.findUnique({
      where: { anonymousToken },
      include: {
        items: {
          include: {
            variant: { include: { inventoryItem: true } },
          },
        },
      },
    });

    if (!guestCart) return;

    const userCart = await tx.cart.upsert({
      where: { userId },
      update: {
        expiresAt: computeCartExpiry(true),
      },
      create: {
        userId,
        discountCode: guestCart.discountCode,
        expiresAt: computeCartExpiry(true),
      },
      include: {
        items: true,
      },
    });

    if (!userCart.discountCode && guestCart.discountCode) {
      await tx.cart.update({
        where: { id: userCart.id },
        data: { discountCode: guestCart.discountCode },
      });
    }

    const existingByVariant = new Map(
      userCart.items.map((item) => [item.variantId, item]),
    );

    for (const guestItem of guestCart.items) {
      const onHand = guestItem.variant.inventoryItem?.onHand ?? 0;
      const reserved = guestItem.variant.inventoryItem?.reserved ?? 0;
      const avail = availableStock(onHand, reserved);
      const existing = existingByVariant.get(guestItem.variantId);
      const nextQty = computeMergedQuantity(
        existing?.quantity ?? 0,
        guestItem.quantity,
        avail,
      );

      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: {
            quantity: nextQty,
            unitPriceSnapshotCents: guestItem.variant.priceCents,
          },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: userCart.id,
            variantId: guestItem.variantId,
            quantity: nextQty,
            unitPriceSnapshotCents: guestItem.variant.priceCents,
          },
        });
      }
    }

    await tx.cart.delete({
      where: { id: guestCart.id },
    });
  });
}

export async function moveCartLineToWishlistTx(params: {
  userId: string;
  cartItemId: string;
  productId: string;
  variantId: string;
  priceAtAddCents: number;
}) {
  await prisma.$transaction(async (tx) => {
    const wishlist = await tx.wishlist.upsert({
      where: { userId: params.userId },
      update: {},
      create: { userId: params.userId },
    });

    const existing = await tx.wishlistItem.findFirst({
      where: {
        wishlistId: wishlist.id,
        productId: params.productId,
        variantId: params.variantId,
      },
    });

    if (!existing) {
      await tx.wishlistItem.create({
        data: {
          wishlistId: wishlist.id,
          productId: params.productId,
          variantId: params.variantId,
          priceAtAddCents: params.priceAtAddCents,
        },
      });
    }

    await tx.cartItem.delete({
      where: { id: params.cartItemId },
    });
  });
}

export async function deleteExpiredCarts(now = new Date()): Promise<number> {
  const result = await prisma.cart.deleteMany({
    where: {
      expiresAt: { lt: now },
    },
  });
  return result.count;
}
