import { OrderStatus, Prisma, prisma } from '@shopwave/db';
import { AppError, type CursorPage } from '@shopwave/shared';
import { z } from 'zod';
import {
  requireAuth,
  requireOwnership,
  requireRole,
  type AuthSession,
} from '../identity/index.js';
import { assertOrderTransition } from './state-machine.js';

export interface CheckoutLineSnapshot {
  variantId: string;
  titleSnapshot: string;
  skuSnapshot: string;
  unitPriceCents: number;
  quantity: number;
}

const lineSnapshotArraySchema = z.array(
  z.object({
    variantId: z.string().uuid(),
    titleSnapshot: z.string().min(1),
    skuSnapshot: z.string().min(1),
    unitPriceCents: z.number().int().min(0),
    quantity: z.number().int().min(1),
  }),
);

export interface OrderSummaryDto {
  id: string;
  number: number;
  status: OrderStatus;
  email: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  shippingCents: number;
  totalCents: number;
  currency: string;
  placedAt: string;
  itemCount: number;
}

export interface OrderDetailDto extends OrderSummaryDto {
  shippingAddress: Record<string, unknown>;
  items: Array<{
    id: string;
    variantId: string;
    titleSnapshot: string;
    skuSnapshot: string;
    unitPriceCents: number;
    quantity: number;
  }>;
  statusHistory: Array<{
    id: string;
    fromState: OrderStatus | null;
    toState: OrderStatus;
    reason: string | null;
    createdAt: string;
  }>;
}

export async function createOrderFromCheckoutTx(
  tx: Prisma.TransactionClient,
  session: {
    id: string;
    userId: string | null;
    anonymousToken: string | null;
    email: string;
    subtotalCents: number;
    discountCents: number;
    taxCents: number;
    shippingCents: number;
    totalCents: number;
    currency: string;
    shippingAddress: Prisma.JsonValue;
    lineSnapshots: Prisma.JsonValue;
  },
) {
  const existing = await tx.order.findUnique({
    where: { checkoutSessionId: session.id },
  });
  if (existing) return existing;

  const lines = lineSnapshotArraySchema.parse(session.lineSnapshots);

  const order = await tx.order.create({
    data: {
      checkoutSessionId: session.id,
      userId: session.userId,
      email: session.email,
      status: OrderStatus.paid,
      subtotalCents: session.subtotalCents,
      discountCents: session.discountCents,
      taxCents: session.taxCents,
      shippingCents: session.shippingCents,
      totalCents: session.totalCents,
      currency: session.currency,
      shippingAddress: session.shippingAddress as Prisma.InputJsonValue,
      items: {
        create: lines.map((line) => ({
          variantId: line.variantId,
          titleSnapshot: line.titleSnapshot,
          skuSnapshot: line.skuSnapshot,
          unitPriceCents: line.unitPriceCents,
          quantity: line.quantity,
        })),
      },
      statusHistory: {
        create: {
          fromState: OrderStatus.pending,
          toState: OrderStatus.paid,
          reason: 'Stripe payment_intent.succeeded',
        },
      },
    },
  });

  if (session.userId) {
    const cart = await tx.cart.findUnique({
      where: { userId: session.userId },
      select: { id: true },
    });
    if (cart) {
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { discountCode: null },
      });
    }
  } else if (session.anonymousToken) {
    const cart = await tx.cart.findUnique({
      where: { anonymousToken: session.anonymousToken },
      select: { id: true },
    });
    if (cart) {
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { discountCode: null },
      });
    }
  }

  return order;
}

export async function listUserOrders(
  session: AuthSession | null,
  params?: { limit?: number; cursor?: string },
): Promise<CursorPage<OrderSummaryDto>> {
  const authed = requireAuth(session);
  const limit = Math.min(Math.max(params?.limit ?? 20, 1), 50);

  const orders = await prisma.order.findMany({
    where: { userId: authed.user.id },
    orderBy: [{ placedAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(params?.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    include: {
      items: { select: { quantity: true } },
    },
  });

  const hasMore = orders.length > limit;
  const pageItems = orders.slice(0, limit);

  return {
    items: pageItems.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      email: o.email,
      subtotalCents: o.subtotalCents,
      discountCents: o.discountCents,
      taxCents: o.taxCents,
      shippingCents: o.shippingCents,
      totalCents: o.totalCents,
      currency: o.currency,
      placedAt: o.placedAt.toISOString(),
      itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    })),
    nextCursor: hasMore ? (pageItems[pageItems.length - 1]?.id ?? null) : null,
  };
}

export async function getOrderDetail(
  orderId: string,
  session: AuthSession | null,
): Promise<OrderDetailDto> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!order) {
    throw new AppError('NOT_FOUND', 'Order was not found', 404);
  }

  requireOwnership(session, order.userId);

  return {
    id: order.id,
    number: order.number,
    status: order.status,
    email: order.email,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    taxCents: order.taxCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    currency: order.currency,
    placedAt: order.placedAt.toISOString(),
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    shippingAddress:
      typeof order.shippingAddress === 'object' && order.shippingAddress !== null
        ? (order.shippingAddress as Record<string, unknown>)
        : {},
    items: order.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      titleSnapshot: item.titleSnapshot,
      skuSnapshot: item.skuSnapshot,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
    })),
    statusHistory: order.statusHistory.map((h) => ({
      id: h.id,
      fromState: h.fromState,
      toState: h.toState,
      reason: h.reason,
      createdAt: h.createdAt.toISOString(),
    })),
  };
}

export async function getOrderByCheckoutSession(checkoutSessionId: string) {
  const order = await prisma.order.findUnique({
    where: { checkoutSessionId },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!order) return null;

  return {
    id: order.id,
    number: order.number,
    status: order.status,
    email: order.email,
    subtotalCents: order.subtotalCents,
    discountCents: order.discountCents,
    taxCents: order.taxCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    currency: order.currency,
    placedAt: order.placedAt.toISOString(),
    itemCount: order.items.reduce((sum, i) => sum + i.quantity, 0),
    shippingAddress:
      typeof order.shippingAddress === 'object' && order.shippingAddress !== null
        ? (order.shippingAddress as Record<string, unknown>)
        : {},
    items: order.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      titleSnapshot: item.titleSnapshot,
      skuSnapshot: item.skuSnapshot,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
    })),
    statusHistory: order.statusHistory.map((h) => ({
      id: h.id,
      fromState: h.fromState,
      toState: h.toState,
      reason: h.reason,
      createdAt: h.createdAt.toISOString(),
    })),
  } satisfies OrderDetailDto;
}

export async function transitionOrderStatusTx(
  tx: Prisma.TransactionClient,
  params: {
    orderId: string;
    toState: OrderStatus;
    actorId?: string | null;
    reason?: string;
    requestId?: string;
  },
) {
  const order = await tx.order.findUnique({
    where: { id: params.orderId },
  });
  if (!order) {
    throw new AppError('NOT_FOUND', 'Order was not found', 404);
  }

  assertOrderTransition(order.status, params.toState);

  const updated = await tx.order.update({
    where: { id: order.id },
    data: { status: params.toState },
  });

  await tx.orderStatusHistory.create({
    data: {
      orderId: order.id,
      fromState: order.status,
      toState: params.toState,
      reason: params.reason,
      actorId: params.actorId ?? null,
    },
  });

  await tx.auditLog.create({
    data: {
      actorId: params.actorId ?? null,
      action: 'order.status_transition',
      entityType: 'order',
      entityId: order.id,
      metadata: { from: order.status, to: params.toState, reason: params.reason },
      requestId: params.requestId,
    },
  });

  await tx.outboxEvent.create({
    data: {
      type: 'order.status_changed',
      payload: {
        orderId: order.id,
        orderNumber: order.number,
        email: order.email,
        from: order.status,
        to: params.toState,
      },
    },
  });

  return updated;
}

export const adminTransitionOrderSchema = z.object({
  status: z.enum([
    'pending',
    'paid',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'refunded',
  ]),
  reason: z.string().trim().max(240).optional(),
});

export async function adminListOrders(
  session: AuthSession | null,
  params?: { status?: OrderStatus; limit?: number; cursor?: string },
): Promise<CursorPage<OrderSummaryDto>> {
  requireRole(session, ['admin', 'super_admin']);
  const limit = Math.min(Math.max(params?.limit ?? 25, 1), 100);

  const orders = await prisma.order.findMany({
    where: {
      ...(params?.status ? { status: params.status } : {}),
    },
    orderBy: [{ placedAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(params?.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    include: {
      items: { select: { quantity: true } },
    },
  });

  const hasMore = orders.length > limit;
  const pageItems = orders.slice(0, limit);

  return {
    items: pageItems.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      email: o.email,
      subtotalCents: o.subtotalCents,
      discountCents: o.discountCents,
      taxCents: o.taxCents,
      shippingCents: o.shippingCents,
      totalCents: o.totalCents,
      currency: o.currency,
      placedAt: o.placedAt.toISOString(),
      itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    })),
    nextCursor: hasMore ? (pageItems[pageItems.length - 1]?.id ?? null) : null,
  };
}

export async function adminTransitionOrderStatus(
  session: AuthSession | null,
  orderId: string,
  rawInput: z.input<typeof adminTransitionOrderSchema>,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  const parsed = adminTransitionOrderSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid order status transition payload',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  return prisma.$transaction((tx) =>
    transitionOrderStatusTx(tx, {
      orderId,
      toState: parsed.data.status as OrderStatus,
      actorId: authed.user.id,
      reason: parsed.data.reason ?? `Admin transitioned to ${parsed.data.status}`,
      requestId,
    }),
  );
}
