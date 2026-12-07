'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card } from '@shopwave/ui';
import { AdminShell } from '@/components/admin-shell';
import { useShop } from '@/components/shop-provider';

interface InventoryRow {
  variantId: string;
  sku: string;
  variantTitle: string;
  productTitle: string;
  onHand: number;
  reserved: number;
  available: number;
  lowStockThreshold: number;
  isLowStock: boolean;
}

export default function AdminInventoryPage() {
  const { user } = useShop();
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [deltas, setDeltas] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadInventory = useCallback(async () => {
    const res = await fetch('/api/v1/admin/inventory', { cache: 'no-store' });
    if (!res.ok) {
      setError('Failed to load inventory');
      return;
    }
    const data = (await res.json()) as { items: InventoryRow[] };
    setItems(data.items);
  }, []);

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'super_admin')) {
      void loadInventory();
    }
  }, [user, loadInventory]);

  async function adjust(variantId: string, delta: number) {
    setError(null);
    const res = await fetch(`/api/v1/admin/inventory/${variantId}/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        delta,
        reason: delta > 0 ? 'restock' : 'admin_adjustment',
      }),
    });
    if (!res.ok) {
      const data = (await res.json()) as { error?: { message?: string } };
      setError(data.error?.message ?? 'Adjustment failed');
      return;
    }
    await loadInventory();
  }

  return (
    <AdminShell
      title="Inventory & Low-Stock Alerts"
      subtitle="Atomic stock adjustments with reservation guards and immutable movement audit trail."
    >
      {error ? (
        <Card className="p-4 text-xs text-[var(--status-danger)]">{error}</Card>
      ) : null}

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">SKU / Product</th>
              <th className="px-4 py-3">On Hand</th>
              <th className="px-4 py-3">Reserved</th>
              <th className="px-4 py-3">Available</th>
              <th className="px-4 py-3">Alert</th>
              <th className="px-4 py-3">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {items.map((row) => (
              <tr key={row.variantId}>
                <td className="px-4 py-3">
                  <div
                    className="truncate max-w-[240px] font-medium"
                    title={`${row.productTitle} — ${row.variantTitle}`}
                  >
                    {row.productTitle}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--text-muted)]">
                    {row.sku} · {row.variantTitle}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  {row.onHand}
                </td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  {row.reserved}
                </td>
                <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                  {row.available}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    tone={
                      row.available <= 0
                        ? 'danger'
                        : row.isLowStock
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {row.available <= 0
                      ? 'OUT OF STOCK'
                      : row.isLowStock
                        ? 'LOW STOCK'
                        : 'HEALTHY'}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="+5"
                      value={deltas[row.variantId] ?? ''}
                      onChange={(e) =>
                        setDeltas((prev) => ({
                          ...prev,
                          [row.variantId]: e.target.value,
                        }))
                      }
                      className="h-8 w-16 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 font-mono text-xs"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const val = Number(deltas[row.variantId] ?? 0);
                        if (val) void adjust(row.variantId, val);
                      }}
                    >
                      Apply
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </AdminShell>
  );
}
