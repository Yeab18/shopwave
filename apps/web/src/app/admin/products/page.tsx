'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatMoney } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { AdminShell } from '@/components/admin-shell';
import { useShop } from '@/components/shop-provider';

interface AdminProductRow {
  id: string;
  slug: string;
  title: string;
  brand: string;
  status: 'draft' | 'published' | 'archived';
  variants: Array<{
    id: string;
    sku: string;
    title: string;
    priceCents: number;
    available: number;
  }>;
}

export default function AdminProductsPage() {
  const { user } = useShop();
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [brand, setBrand] = useState('Kuro Hardware');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [variantTitle, setVariantTitle] = useState('Standard Edition');
  const [priceCents, setPriceCents] = useState('14900');
  const [initialStock, setInitialStock] = useState('15');

  const loadProducts = useCallback(async () => {
    const res = await fetch('/api/v1/admin/products', { cache: 'no-store' });
    if (!res.ok) {
      setError('Unable to load products');
      return;
    }
    const data = (await res.json()) as { products: AdminProductRow[] };
    setProducts(data.products);
  }, []);

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'super_admin')) {
      void loadProducts();
    }
  }, [user, loadProducts]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch('/api/v1/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          slug,
          brand,
          description,
          status: 'published',
          variant: {
            sku,
            title: variantTitle,
            priceCents: Number(priceCents),
            initialStock: Number(initialStock),
          },
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        setError(data.error?.message ?? 'Failed to create product');
        return;
      }
      setTitle('');
      setSlug('');
      setDescription('');
      setSku('');
      await loadProducts();
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(
    productId: string,
    status: 'draft' | 'published' | 'archived',
  ) {
    await fetch(`/api/v1/admin/products/${productId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    await loadProducts();
  }

  return (
    <AdminShell
      title="Catalog Manager"
      subtitle="Create products, manage draft/published lifecycle, and inspect SKUs."
    >
      <Card className="p-5">
        <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Add New Product
        </h2>
        <form
          onSubmit={handleCreate}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            required
            placeholder="Product title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
          />
          <input
            required
            placeholder="slug-like-this"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs"
          />
          <input
            required
            placeholder="Brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
          />
          <input
            required
            placeholder="Initial SKU (e.g. KUR-NEW-01)"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs"
          />
          <input
            required
            placeholder="Variant title"
            value={variantTitle}
            onChange={(e) => setVariantTitle(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              type="number"
              min={100}
              placeholder="Price cents"
              value={priceCents}
              onChange={(e) => setPriceCents(e.target.value)}
              className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs"
            />
            <input
              required
              type="number"
              min={0}
              placeholder="Stock"
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
              className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs"
            />
          </div>
          <input
            required
            placeholder="Description (min 10 chars)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm sm:col-span-2"
          />
          <Button type="submit" disabled={creating} size="sm">
            {creating ? 'Creating...' : 'Create Published Product'}
          </Button>
        </form>
        {error ? (
          <p className="mt-3 text-xs text-[var(--status-danger)]">{error}</p>
        ) : null}
      </Card>

      <Card className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-mono text-[11px] uppercase text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Primary SKU</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Avail</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {products.map((p) => {
              const v = p.variants[0];
              return (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <div
                      className="truncate max-w-[240px] font-medium"
                      title={p.title}
                    >
                      {p.title}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)]">
                      {p.brand}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {v?.sku ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {v ? formatMoney(v.priceCents, 'USD') : '—'}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {v?.available ?? 0}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        p.status === 'published'
                          ? 'success'
                          : p.status === 'draft'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      {p.status !== 'published' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            void handleStatusChange(p.id, 'published')
                          }
                        >
                          Publish
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleStatusChange(p.id, 'draft')}
                        >
                          Unpublish
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </AdminShell>
  );
}
