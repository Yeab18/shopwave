'use client';

import { useCallback, useEffect, useState } from 'react';
import type { OrderSummaryDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { AdminShell } from '@/components/admin-shell';
import { useShop } from '@/components/shop-provider';

export default function AdminOrdersPage() {
  const { user } = useShop();
  const [orders, setOrders] = useState<OrderSummaryDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    const qs = statusFilter
      ? `?status=${encodeURIComponent(statusFilter)}`
      : '';
    const res = await fetch(`/api/v1/admin/orders${qs}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      setError('Failed to load orders');
      return;
    }
    const data = (await res.json()) as { items: OrderSummaryDto[] };
    setOrders(data.items);
  }, [statusFilter]);

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'super_admin')) {
      void loadOrders();
    }
  }, [user, loadOrders]);

  async function transition(orderId: string, status: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: { message?: string } };
      setError(data.error?.message ?? 'Invalid transition');
      return;
    }
    await loadOrders();
  }

  async function refund(orderId: string) {
    setError(null);
    const res = await fetch(`/api/v1/admin/orders/${orderId}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Admin issued refund via console' }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: { message?: string } };
      setError(data.error?.message ?? 'Refund failed');
      return;
    }
    await loadOrders();
  }

  return (
    <AdminShell
      title="Order Fulfillment Queue"
      subtitle="Transition orders across the validated state machine and issue audited refunds."
    >
      <div className="flex flex-wrap items-center gap-2">
        {['', 'paid', 'processing', 'shipped', 'delivered', 'refunded'].map(
          (st) => (
            <Button
              key={st || 'all'}
              variant={statusFilter === st ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setStatusFilter(st)}
            >
              {st ? st.toUpperCase() : 'ALL'}
            </Button>
          ),
        )}
      </div>

      {error ? (
        <Card className="p-4 text-xs text-[var(--status-danger)]">{error}</Card>
      ) : null}

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Workflow Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {orders.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-sm text-[var(--text-secondary)]"
                >
                  No orders matching this filter.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id}>
                  <td className="px-4 py-3 font-mono font-semibold">
                    #{order.number}
                  </td>
                  <td className="px-4 py-3">
                    <div
                      className="truncate max-w-[200px]"
                      title={order.email}
                    >
                      {order.email}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {formatMoney(
                      order.totalCents,
                      (order.currency as CurrencyCode) ?? 'USD',
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">{order.status.toUpperCase()}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {order.status === 'paid' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void transition(order.id, 'processing')}
                        >
                          Process
                        </Button>
                      ) : null}
                      {order.status === 'processing' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void transition(order.id, 'shipped')}
                        >
                          Mark Shipped
                        </Button>
                      ) : null}
                      {order.status === 'shipped' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void transition(order.id, 'delivered')}
                        >
                          Mark Delivered
                        </Button>
                      ) : null}
                      {order.status === 'paid' ||
                      order.status === 'processing' ||
                      order.status === 'delivered' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void refund(order.id)}
                        >
                          Refund
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </AdminShell>
  );
}
