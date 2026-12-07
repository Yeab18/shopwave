'use client';

import { useEffect, useState } from 'react';
import type { AdminDashboardMetricsDto } from '@shopwave/modules';
import { formatMoney } from '@shopwave/shared';
import { Badge, Card } from '@shopwave/ui';
import { AdminShell } from '@/components/admin-shell';
import { useShop } from '@/components/shop-provider';

export default function AdminDashboardPage() {
  const { user } = useShop();
  const [metrics, setMetrics] = useState<AdminDashboardMetricsDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) return;
    async function load() {
      try {
        const res = await fetch('/api/v1/admin/metrics', {
          cache: 'no-store',
        });
        if (!res.ok) {
          setError('Unable to fetch dashboard metrics.');
          return;
        }
        const data = (await res.json()) as {
          metrics: AdminDashboardMetricsDto;
        };
        setMetrics(data.metrics);
      } catch {
        setError('Network error loading admin metrics.');
      }
    }
    void load();
  }, [user]);

  return (
    <AdminShell
      title="Operations Overview"
      subtitle="Real-time revenue, conversion funnel, inventory health, and top-performing hardware."
    >
      {error ? (
        <Card className="p-6 text-sm text-[var(--status-danger)]">{error}</Card>
      ) : !metrics ? (
        <Card className="p-6 font-mono text-xs text-[var(--text-muted)]">
          Loading dashboard metrics...
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Confirmed Revenue
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {formatMoney(metrics.revenueCents, 'USD')}
              </p>
            </Card>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Paid Orders
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {metrics.paidOrdersCount} / {metrics.totalOrdersCount}
              </p>
            </Card>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Low-Stock Alerts
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--status-warning)]">
                {metrics.lowStockCount}
              </p>
            </Card>
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Checkout Conversion
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">
                {metrics.funnel.checkouts > 0
                  ? `${Math.round((metrics.funnel.completedOrders / metrics.funnel.checkouts) * 100)}%`
                  : '0%'}
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Conversion Funnel
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
                  <dt>Active Carts</dt>
                  <dd className="font-mono tabular-nums">
                    {metrics.funnel.carts}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
                  <dt>Checkout Sessions Started</dt>
                  <dd className="font-mono tabular-nums">
                    {metrics.funnel.checkouts}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>Confirmed Orders</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[var(--status-success)]">
                    {metrics.funnel.completedOrders}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card className="p-5">
              <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Top Products by Revenue
              </h2>
              {metrics.topProducts.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--text-secondary)]">
                  No confirmed sales recorded yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
                  {metrics.topProducts.map((p) => (
                    <li
                      key={p.sku}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate max-w-[240px] font-medium" title={p.title}>
                          {p.title}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)]">
                          {p.sku} · {p.unitsSold} sold
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatMoney(p.revenueCents, 'USD')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card className="p-5">
            <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Most-Wishlisted Products
            </h2>
            {metrics.mostWishlisted.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--text-secondary)]">
                No wishlist saves recorded yet.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {metrics.mostWishlisted.map((item) => (
                  <Badge key={item.productId} tone="neutral">
                    {item.title} ({item.wishlistCount})
                  </Badge>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </AdminShell>
  );
}
