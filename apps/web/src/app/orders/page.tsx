'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { OrderSummaryDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

function statusTone(status: string) {
  switch (status) {
    case 'paid':
    case 'delivered':
      return 'success' as const;
    case 'processing':
    case 'shipped':
      return 'accent' as const;
    case 'cancelled':
    case 'refunded':
      return 'danger' as const;
    default:
      return 'warning' as const;
  }
}

export default function OrdersPage() {
  const { user } = useShop();
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchOrders(cursor?: string) {
    setLoading(true);
    try {
      const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
      const res = await fetch(`/api/v1/orders${qs}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        items: OrderSummaryDto[];
        nextCursor: string | null;
      };
      setOrders((prev) => (cursor ? [...prev, ...data.items] : data.items));
      setNextCursor(data.nextCursor);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      void fetchOrders();
    } else {
      setLoading(false);
    }
  }, [user]);

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main
        id="main-content"
        className="mx-auto max-w-[1400px] px-4 py-10 sm:px-8"
      >
        <div className="flex items-end justify-between border-b border-[var(--border-hairline)] pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Account History
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Your Orders
            </h1>
          </div>
          <Link
            href="/products"
            className="font-mono text-xs text-[var(--accent-primary)] hover:underline"
          >
            Browse Hardware →
          </Link>
        </div>

        {!user ? (
          <Card className="mt-8 p-8 text-center">
            <h2 className="text-lg font-semibold">Sign in to view orders</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Authenticate to track shipments and download order invoices.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex h-10 items-center rounded-md bg-[var(--accent-primary)] px-5 text-xs font-medium text-[var(--accent-foreground)]"
            >
              Sign In
            </Link>
          </Card>
        ) : loading && orders.length === 0 ? (
          <Card className="mt-8 p-8 text-center font-mono text-xs text-[var(--text-muted)]">
            Loading orders...
          </Card>
        ) : orders.length === 0 ? (
          <Card className="mt-8 p-10 text-center">
            <h2 className="text-lg font-semibold">No orders placed yet</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Once you complete a checkout, your orders and tracking states will
              appear here.
            </p>
          </Card>
        ) : (
          <div className="mt-8 space-y-4">
            {orders.map((order) => (
              <Card
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold">
                      Order #{order.number}
                    </span>
                    <Badge tone={statusTone(order.status)}>
                      {order.status.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                    Placed {new Date(order.placedAt).toLocaleDateString()} ·{' '}
                    {order.itemCount} item(s)
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono text-base font-semibold tabular-nums">
                    {formatMoney(
                      order.totalCents,
                      (order.currency as CurrencyCode) ?? 'USD',
                    )}
                  </span>
                  <Link
                    href={`/orders/${order.id}`}
                    className="inline-flex h-9 items-center rounded-md border border-[var(--border-hairline)] px-3.5 font-mono text-xs hover:border-[var(--border-strong)]"
                  >
                    Details →
                  </Link>
                </div>
              </Card>
            ))}

            {nextCursor ? (
              <div className="pt-4 text-center">
                <Button
                  variant="secondary"
                  onClick={() => void fetchOrders(nextCursor)}
                  disabled={loading}
                >
                  Load Older Orders
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
