import { OrderStatus, prisma } from '@shopwave/db';
import type { CursorPage } from '@shopwave/shared';
import { requireRole, type AuthSession } from '../identity/index.js';
import { availableStock } from '../inventory/index.js';

export interface AdminDashboardMetricsDto {
  revenueCents: number;
  paidOrdersCount: number;
  totalOrdersCount: number;
  lowStockCount: number;
  funnel: {
    carts: number;
    checkouts: number;
    completedOrders: number;
  };
  ordersByStatus: Record<string, number>;
  topProducts: Array<{
    sku: string;
    title: string;
    unitsSold: number;
    revenueCents: number;
  }>;
  mostWishlisted: Array<{
    productId: string;
    title: string;
    slug: string;
    wishlistCount: number;
  }>;
}

export interface AuditLogDto {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  requestId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  createdAt: string;
}

export async function getAdminDashboardMetrics(
  session: AuthSession | null,
): Promise<AdminDashboardMetricsDto> {
  requireRole(session, ['admin', 'super_admin']);

  const revenueStatuses: OrderStatus[] = [
    OrderStatus.paid,
    OrderStatus.processing,
    OrderStatus.shipped,
    OrderStatus.delivered,
  ];

  const [
    revenueAgg,
    statusGroups,
    cartCount,
    checkoutCount,
    inventoryRows,
    orderItems,
    wishlistGroups,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { status: { in: revenueStatuses } },
      _sum: { totalCents: true },
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.cart.count(),
    prisma.checkoutSession.count(),
    prisma.inventoryItem.findMany({
      select: { onHand: true, reserved: true, lowStockThreshold: true },
    }),
    prisma.orderItem.findMany({
      where: { order: { status: { in: revenueStatuses } } },
      select: {
        skuSnapshot: true,
        titleSnapshot: true,
        quantity: true,
        unitPriceCents: true,
      },
    }),
    prisma.wishlistItem.groupBy({
      by: ['productId'],
      _count: { _all: true },
      orderBy: { _count: { productId: 'desc' } },
      take: 5,
    }),
  ]);

  const ordersByStatus: Record<string, number> = {};
  let totalOrdersCount = 0;
  for (const row of statusGroups) {
    ordersByStatus[row.status] = row._count._all;
    totalOrdersCount += row._count._all;
  }

  const lowStockCount = inventoryRows.filter(
    (inv) => availableStock(inv.onHand, inv.reserved) <= inv.lowStockThreshold,
  ).length;

  const productRollup = new Map<
    string,
    { sku: string; title: string; unitsSold: number; revenueCents: number }
  >();
  for (const item of orderItems) {
    const existing = productRollup.get(item.skuSnapshot);
    if (existing) {
      existing.unitsSold += item.quantity;
      existing.revenueCents += item.unitPriceCents * item.quantity;
    } else {
      productRollup.set(item.skuSnapshot, {
        sku: item.skuSnapshot,
        title: item.titleSnapshot,
        unitsSold: item.quantity,
        revenueCents: item.unitPriceCents * item.quantity,
      });
    }
  }
  const topProducts = [...productRollup.values()]
    .sort((a, b) => b.revenueCents - a.revenueCents)
    .slice(0, 5);

  const wishProductIds = wishlistGroups.map((w) => w.productId);
  const wishProducts =
    wishProductIds.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: wishProductIds } },
          select: { id: true, title: true, slug: true },
        })
      : [];
  const wishById = new Map(wishProducts.map((p) => [p.id, p]));

  const mostWishlisted = wishlistGroups.map((w) => {
    const prod = wishById.get(w.productId);
    return {
      productId: w.productId,
      title: prod?.title ?? 'Unknown Product',
      slug: prod?.slug ?? '',
      wishlistCount: w._count._all,
    };
  });

  return {
    revenueCents: revenueAgg._sum.totalCents ?? 0,
    paidOrdersCount: revenueAgg._count._all,
    totalOrdersCount,
    lowStockCount,
    funnel: {
      carts: cartCount,
      checkouts: checkoutCount,
      completedOrders: revenueAgg._count._all,
    },
    ordersByStatus,
    topProducts,
    mostWishlisted,
  };
}

export async function listAuditLogs(
  session: AuthSession | null,
  params?: { entityType?: string; limit?: number; cursor?: string },
): Promise<CursorPage<AuditLogDto>> {
  requireRole(session, ['admin', 'super_admin']);
  const limit = Math.min(Math.max(params?.limit ?? 30, 1), 100);

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(params?.entityType ? { entityType: params.entityType } : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(params?.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
    include: {
      actor: { select: { email: true, role: true } },
    },
  });

  const hasMore = logs.length > limit;
  const pageItems = logs.slice(0, limit);

  return {
    items: pageItems.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      metadata:
        typeof log.metadata === 'object' && log.metadata !== null
          ? (log.metadata as Record<string, unknown>)
          : {},
      requestId: log.requestId,
      actorEmail: log.actor?.email ?? null,
      actorRole: log.actor?.role ?? null,
      createdAt: log.createdAt.toISOString(),
    })),
    nextCursor: hasMore ? (pageItems[pageItems.length - 1]?.id ?? null) : null,
  };
}
