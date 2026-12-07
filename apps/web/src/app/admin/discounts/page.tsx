'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AuditLogDto } from '@shopwave/modules';
import { Badge, Button, Card } from '@shopwave/ui';
import { AdminShell } from '@/components/admin-shell';
import { useShop } from '@/components/shop-provider';

interface DiscountRow {
  id: string;
  code: string;
  type: 'percentage' | 'fixed_amount';
  value: number;
  usedCount: number;
  isActive: boolean;
}

export default function AdminDiscountsAndAuditPage() {
  const { user } = useShop();
  const [discounts, setDiscounts] = useState<DiscountRow[]>([]);
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [code, setCode] = useState('');
  const [value, setValue] = useState('1500');

  const loadAll = useCallback(async () => {
    const [dRes, lRes] = await Promise.all([
      fetch('/api/v1/admin/discounts', { cache: 'no-store' }),
      fetch('/api/v1/admin/audit-logs', { cache: 'no-store' }),
    ]);
    if (dRes.ok) {
      const d = (await dRes.json()) as { discounts: DiscountRow[] };
      setDiscounts(d.discounts);
    }
    if (lRes.ok) {
      const l = (await lRes.json()) as { items: AuditLogDto[] };
      setLogs(l.items);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'super_admin')) {
      void loadAll();
    }
  }, [user, loadAll]);

  async function handleCreateDiscount(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/v1/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        type: 'percentage',
        value: Number(value),
      }),
    });
    if (res.ok) {
      setCode('');
      await loadAll();
    }
  }

  return (
    <AdminShell
      title="Promotions & Audit Trail"
      subtitle="Manage promo codes and inspect the append-only security & admin audit log."
    >
      <Card className="p-5 space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Discount Codes
        </h2>
        <form
          onSubmit={handleCreateDiscount}
          className="flex flex-wrap gap-2"
        >
          <input
            required
            placeholder="Code (e.g. LAUNCH15)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs uppercase"
          />
          <input
            required
            type="number"
            min={100}
            max={10000}
            placeholder="Basis points (1500 = 15%)"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-9 w-44 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs"
          />
          <Button type="submit" size="sm">
            Create Percentage Promo
          </Button>
        </form>

        <div className="divide-y divide-[var(--border-hairline)]">
          {discounts.map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <div>
                <span className="font-mono font-semibold">{d.code}</span>
                <span className="ml-3 font-mono text-xs text-[var(--text-muted)]">
                  {d.type === 'percentage'
                    ? `${(d.value / 100).toFixed(1)}% off`
                    : `${d.value} cents off`}{' '}
                  · {d.usedCount} redemptions
                </span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await fetch(`/api/v1/admin/discounts/${d.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isActive: !d.isActive }),
                  });
                  await loadAll();
                }}
              >
                {d.isActive ? 'Disable' : 'Enable'}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Admin Audit Log (ADM-5)
        </h2>
        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--text-secondary)]">
            No audit events recorded yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--border-hairline)] text-xs">
            {logs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{log.action}</Badge>
                  <span className="font-mono text-[var(--text-secondary)]">
                    {log.entityType}:{log.entityId.slice(0, 8)}
                  </span>
                  {log.actorEmail ? (
                    <span className="text-[var(--text-muted)]">
                      by {log.actorEmail}
                    </span>
                  ) : null}
                </div>
                <span className="font-mono text-[var(--text-muted)]">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminShell>
  );
}
