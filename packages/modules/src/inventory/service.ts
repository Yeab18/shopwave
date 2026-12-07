import {
  CheckoutSessionStatus,
  Prisma,
  prisma,
  StockMovementReason,
  StockReservationStatus,
} from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import { z } from 'zod';
import { requireRole, type AuthSession } from '../identity/index.js';

export interface ReserveItemInput {
  variantId: string;
  quantity: number;
}

export function availableStock(onHand: number, reserved: number): number {
  return Math.max(0, onHand - reserved);
}

/**
 * Atomically reserves stock for a checkout session inside an active transaction.
 * Items are sorted by variantId to avoid lock-order deadlocks under concurrency.
 */
export async function reserveStockForCheckoutTx(
  tx: Prisma.TransactionClient,
  params: {
    checkoutId: string;
    items: readonly ReserveItemInput[];
    expiresAt: Date;
  },
): Promise<void> {
  const sorted = [...params.items].sort((a, b) =>
    a.variantId.localeCompare(b.variantId),
  );

  for (const item of sorted) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new AppError('BAD_REQUEST', 'Invalid reservation quantity', 400);
    }

    const updated = await tx.$executeRaw`
      UPDATE "inventory_items"
      SET "reserved" = "reserved" + ${item.quantity},
          "updated_at" = NOW()
      WHERE "variant_id" = ${item.variantId}::uuid
        AND ("on_hand" - "reserved") >= ${item.quantity}
    `;

    if (updated !== 1) {
      throw new AppError(
        'INSUFFICIENT_STOCK',
        'Insufficient available inventory to reserve item for checkout',
        409,
        { variantId: item.variantId, requestedQuantity: item.quantity },
      );
    }

    await tx.stockReservation.create({
      data: {
        variantId: item.variantId,
        checkoutId: params.checkoutId,
        quantity: item.quantity,
        expiresAt: params.expiresAt,
        status: StockReservationStatus.active,
      },
    });

    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        delta: -item.quantity,
        reason: StockMovementReason.checkout_reserve,
        reference: params.checkoutId,
      },
    });
  }
}

/**
 * Commits active reservations when payment succeeds: decrements both on_hand and reserved.
 */
export async function commitReservationsForOrderTx(
  tx: Prisma.TransactionClient,
  checkoutId: string,
  orderId: string,
): Promise<void> {
  const reservations = await tx.stockReservation.findMany({
    where: {
      checkoutId,
      status: StockReservationStatus.active,
    },
    orderBy: { variantId: 'asc' },
  });

  for (const resv of reservations) {
    const updated = await tx.$executeRaw`
      UPDATE "inventory_items"
      SET "on_hand" = "on_hand" - ${resv.quantity},
          "reserved" = "reserved" - ${resv.quantity},
          "updated_at" = NOW()
      WHERE "variant_id" = ${resv.variantId}::uuid
        AND "on_hand" >= ${resv.quantity}
        AND "reserved" >= ${resv.quantity}
    `;

    if (updated !== 1) {
      throw new AppError(
        'CONFLICT',
        'Inventory reservation invariant violated during commit',
        409,
        { variantId: resv.variantId, checkoutId },
      );
    }

    await tx.stockReservation.update({
      where: { id: resv.id },
      data: { status: StockReservationStatus.committed },
    });

    await tx.stockMovement.create({
      data: {
        variantId: resv.variantId,
        delta: -resv.quantity,
        reason: StockMovementReason.order_commit,
        reference: orderId,
      },
    });

    const inv = await tx.inventoryItem.findUnique({
      where: { variantId: resv.variantId },
    });
    if (inv && availableStock(inv.onHand, inv.reserved) <= inv.lowStockThreshold) {
      await tx.outboxEvent.create({
        data: {
          type: 'stock.low',
          payload: {
            variantId: inv.variantId,
            available: availableStock(inv.onHand, inv.reserved),
            threshold: inv.lowStockThreshold,
          },
        },
      });
    }
  }
}

/**
 * Releases active reservations on checkout expiry, cancellation, or payment failure.
 */
export async function releaseReservationsForCheckoutTx(
  tx: Prisma.TransactionClient,
  checkoutId: string,
): Promise<number> {
  const reservations = await tx.stockReservation.findMany({
    where: {
      checkoutId,
      status: StockReservationStatus.active,
    },
    orderBy: { variantId: 'asc' },
  });

  for (const resv of reservations) {
    await tx.$executeRaw`
      UPDATE "inventory_items"
      SET "reserved" = GREATEST(0, "reserved" - ${resv.quantity}),
          "updated_at" = NOW()
      WHERE "variant_id" = ${resv.variantId}::uuid
    `;

    await tx.stockReservation.update({
      where: { id: resv.id },
      data: { status: StockReservationStatus.released },
    });

    await tx.stockMovement.create({
      data: {
        variantId: resv.variantId,
        delta: resv.quantity,
        reason: StockMovementReason.checkout_release,
        reference: checkoutId,
      },
    });
  }

  return reservations.length;
}

/**
 * Scheduled job: releases stock from expired open checkout sessions.
 */
export async function releaseExpiredReservations(now = new Date()): Promise<number> {
  const expiredSessions = await prisma.checkoutSession.findMany({
    where: {
      status: CheckoutSessionStatus.open,
      expiresAt: { lte: now },
    },
    select: { id: true },
    take: 100,
  });

  let releasedSessions = 0;
  for (const session of expiredSessions) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.checkoutSession.updateMany({
        where: {
          id: session.id,
          status: CheckoutSessionStatus.open,
        },
        data: { status: CheckoutSessionStatus.expired },
      });

      if (updated.count === 1) {
        await releaseReservationsForCheckoutTx(tx, session.id);
        releasedSessions += 1;
      }
    });
  }

  return releasedSessions;
}

export const adjustInventorySchema = z.object({
  delta: z.coerce
    .number()
    .int()
    .refine((n) => n !== 0, 'Delta cannot be zero'),
  reason: z.enum(['admin_adjustment', 'restock', 'return_restock']),
  note: z.string().trim().max(200).optional(),
});

export async function adminListInventory(session: AuthSession | null) {
  requireRole(session, ['admin', 'super_admin']);

  const items = await prisma.inventoryItem.findMany({
    include: {
      variant: {
        include: {
          product: { select: { id: true, title: true, slug: true, brand: true } },
        },
      },
      movements: {
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
    },
    orderBy: { updatedAt: 'desc' },
  });

  return items.map((item) => {
    const avail = availableStock(item.onHand, item.reserved);
    return {
      variantId: item.variantId,
      sku: item.variant.sku,
      variantTitle: item.variant.title,
      productId: item.variant.product.id,
      productTitle: item.variant.product.title,
      brand: item.variant.product.brand,
      onHand: item.onHand,
      reserved: item.reserved,
      available: avail,
      lowStockThreshold: item.lowStockThreshold,
      isLowStock: avail <= item.lowStockThreshold,
      recentMovements: item.movements.map((m) => ({
        id: m.id,
        delta: m.delta,
        reason: m.reason,
        reference: m.reference,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  });
}

export async function adminAdjustStock(
  session: AuthSession | null,
  variantId: string,
  rawInput: z.input<typeof adjustInventorySchema>,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  const parsed = adjustInventorySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid inventory adjustment payload',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const { delta, reason, note } = parsed.data;

  return prisma.$transaction(async (tx) => {
    const before = await tx.inventoryItem.findUnique({
      where: { variantId },
    });
    if (!before) {
      throw new AppError('NOT_FOUND', 'Inventory item not found', 404);
    }

    const updated = await tx.$executeRaw`
      UPDATE "inventory_items"
      SET "on_hand" = "on_hand" + ${delta},
          "updated_at" = NOW()
      WHERE "variant_id" = ${variantId}::uuid
        AND ("on_hand" + ${delta}) >= "reserved"
        AND ("on_hand" + ${delta}) >= 0
    `;

    if (updated !== 1) {
      throw new AppError(
        'CONFLICT',
        'Adjustment would drop on-hand stock below active reservations or zero',
        409,
      );
    }

    const reasonEnum =
      reason === 'restock'
        ? StockMovementReason.restock
        : reason === 'return_restock'
          ? StockMovementReason.return_restock
          : StockMovementReason.admin_adjustment;

    await tx.stockMovement.create({
      data: {
        variantId,
        delta,
        reason: reasonEnum,
        reference: note ?? requestId,
        actorId: authed.user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: authed.user.id,
        action: 'inventory.adjusted',
        entityType: 'inventory_item',
        entityId: variantId,
        metadata: { delta, reason, note, previousOnHand: before.onHand },
        requestId,
      },
    });

    const after = await tx.inventoryItem.findUniqueOrThrow({
      where: { variantId },
    });

    const prevAvail = availableStock(before.onHand, before.reserved);
    const nextAvail = availableStock(after.onHand, after.reserved);
    if (prevAvail <= 0 && nextAvail > 0) {
      await tx.outboxEvent.create({
        data: {
          type: 'stock.restocked',
          payload: { variantId, available: nextAvail },
        },
      });
    }

    return {
      variantId: after.variantId,
      onHand: after.onHand,
      reserved: after.reserved,
      available: nextAvail,
    };
  });
}
