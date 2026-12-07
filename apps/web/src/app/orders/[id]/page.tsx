'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { OrderDetailDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { StorefrontHeader } from '@/components/storefront-header';

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    async function load() {
      try {
        const res = await fetch(`/api/v1/orders/${params.id}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setError('Unable to load order details.');
          return;
        }
        const data = (await res.json()) as { order: OrderDetailDto };
        setOrder(data.order);
      } catch {
        setError('Network error loading order.');
      }
    }
    void load();
  }, [params?.id]);

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main id="main-content" className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/orders"
            className="font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            ← Back to Orders
          </Link>
          {order ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.print()}
            >
              Print Invoice
            </Button>
          ) : null}
        </div>

        {error ? (
          <Card className="p-8 text-center text-sm text-[var(--status-danger)]">
            {error}
          </Card>
        ) : !order ? (
          <Card className="p-8 text-center font-mono text-xs text-[var(--text-muted)]">
            Loading order...
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
                <div>
                  <Badge tone="success">{order.status.toUpperCase()}</Badge>
                  <h1 className="mt-3 text-2xl font-semibold tracking-tight">
                    Order #{order.number}
                  </h1>
                  <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                    Placed {new Date(order.placedAt).toLocaleString()} ·{' '}
                    {order.email}
                  </p>
                </div>
                <span className="font-mono text-xl font-semibold tabular-nums">
                  {formatMoney(
                    order.totalCents,
                    (order.currency as CurrencyCode) ?? 'USD',
                  )}
                </span>
              </div>

              <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div>
                      <p className="font-medium">{item.titleSnapshot}</p>
                      <p className="font-mono text-xs text-[var(--text-muted)]">
                        SKU {item.skuSnapshot} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums">
                      {formatMoney(
                        item.unitPriceCents * item.quantity,
                        (order.currency as CurrencyCode) ?? 'USD',
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-1.5 border-t border-[var(--border-hairline)] pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Subtotal</dt>
                  <dd className="font-mono tabular-nums">
                    {formatMoney(
                      order.subtotalCents,
                      (order.currency as CurrencyCode) ?? 'USD',
                    )}
                  </dd>
                </div>
                {order.discountCents > 0 ? (
                  <div className="flex justify-between text-[var(--status-success)]">
                    <dt>Discount</dt>
                    <dd className="font-mono tabular-nums">
                      -
                      {formatMoney(
                        order.discountCents,
                        (order.currency as CurrencyCode) ?? 'USD',
                      )}
                    </dd>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Shipping</dt>
                  <dd className="font-mono tabular-nums">
                    {order.shippingCents === 0
                      ? 'FREE'
                      : formatMoney(
                          order.shippingCents,
                          (order.currency as CurrencyCode) ?? 'USD',
                        )}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Tax</dt>
                  <dd className="font-mono tabular-nums">
                    {formatMoney(
                      order.taxCents,
                      (order.currency as CurrencyCode) ?? 'USD',
                    )}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="p-6">
              <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Status Timeline
              </h2>
              <ul className="mt-4 space-y-3">
                {order.statusHistory.map((h) => (
                  <li
                    key={h.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold uppercase">
                        {h.toState}
                      </span>
                      {h.reason ? (
                        <span className="ml-2 text-[var(--text-secondary)]">
                          — {h.reason}
                        </span>
                      ) : null}
                    </div>
                    <span className="font-mono text-[var(--text-muted)]">
                      {new Date(h.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
