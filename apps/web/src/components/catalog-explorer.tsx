'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type {
  CategoryNode,
  ListProductsResult,
  ProductCardDto,
} from '@shopwave/modules';
import { formatMoney } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { ProductCard } from './product-card';

interface ActiveFilters {
  q?: string;
  category?: string;
  brand?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  inStockOnly?: boolean;
  minRating?: number;
  sort: string;
}

function buildFilterUrl(filters: ActiveFilters, cursor?: string): string {
  const sp = new URLSearchParams();
  if (filters.q) sp.set('q', filters.q);
  if (filters.category) sp.set('category', filters.category);
  if (filters.brand) sp.set('brand', filters.brand);
  if (filters.minPriceCents !== undefined)
    sp.set('minPriceCents', String(filters.minPriceCents));
  if (filters.maxPriceCents !== undefined)
    sp.set('maxPriceCents', String(filters.maxPriceCents));
  if (filters.inStockOnly) sp.set('inStockOnly', 'true');
  if (filters.minRating !== undefined)
    sp.set('minRating', String(filters.minRating));
  if (filters.sort && filters.sort !== 'newest') sp.set('sort', filters.sort);
  if (cursor) sp.set('cursor', cursor);
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export function CatalogExplorer({
  initialResult,
  categories,
  initialFilters,
}: {
  initialResult: ListProductsResult;
  categories: CategoryNode[];
  initialFilters: ActiveFilters;
}) {
  const router = useRouter();
  const [items, setItems] = useState<ProductCardDto[]>(initialResult.items);
  const [nextCursor, setNextCursor] = useState<string | null>(
    initialResult.nextCursor,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filtersOpenMobile, setFiltersOpenMobile] = useState(false);

  const [prevInitial, setPrevInitial] = useState(initialResult);
  if (prevInitial !== initialResult) {
    setPrevInitial(initialResult);
    setItems(initialResult.items);
    setNextCursor(initialResult.nextCursor);
    setLoadError(null);
  }

  function applyFilters(patch: Partial<ActiveFilters>) {
    const next: ActiveFilters = { ...initialFilters, ...patch };
    router.push(`/products${buildFilterUrl(next)}`);
  }

  function resetFilters() {
    router.push('/products');
  }

  async function handleLoadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadError(null);
    try {
      const res = await fetch(
        `/api/v1/search${buildFilterUrl(initialFilters, nextCursor)}`,
      );
      if (!res.ok) throw new Error('Failed to load more products');
      const data = (await res.json()) as ListProductsResult;
      setItems((prev) => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch {
      setLoadError('Could not load additional products. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  }

  const facets = initialResult.facets;

  const filterSidebar = (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Categories
          </h2>
          {initialFilters.category ? (
            <button
              type="button"
              onClick={() => applyFilters({ category: undefined })}
              className="font-mono text-[11px] text-[var(--accent-primary)] hover:underline"
            >
              Clear
            </button>
          ) : null}
        </div>
        <ul className="mt-3 space-y-1.5 text-sm">
          {categories.map((cat) => {
            const active = initialFilters.category === cat.slug;
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() =>
                    applyFilters({ category: active ? undefined : cat.slug })
                  }
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)]/10 font-medium text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                    {cat.productCount}
                  </span>
                </button>
                {cat.children.length > 0 ? (
                  <ul className="mt-1 space-y-1 border-l border-[var(--border-hairline)] pl-3 ml-2.5">
                    {cat.children.map((child) => {
                      const childActive = initialFilters.category === child.slug;
                      return (
                        <li key={child.id}>
                          <button
                            type="button"
                            onClick={() =>
                              applyFilters({
                                category: childActive ? undefined : child.slug,
                              })
                            }
                            className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-xs ${
                              childActive
                                ? 'font-medium text-[var(--accent-primary)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <span>{child.name}</span>
                            <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                              {child.productCount}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      {facets && facets.brands.length > 0 ? (
        <div className="border-t border-[var(--border-hairline)] pt-5">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Brand
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {facets.brands.map((brand) => {
              const active =
                initialFilters.brand?.toLowerCase() === brand.name.toLowerCase();
              return (
                <button
                  key={brand.name}
                  type="button"
                  onClick={() =>
                    applyFilters({ brand: active ? undefined : brand.name })
                  }
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {brand.name} ({brand.count})
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="border-t border-[var(--border-hairline)] pt-5 space-y-3">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Availability &amp; Price
        </h2>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={Boolean(initialFilters.inStockOnly)}
            onChange={(e) =>
              applyFilters({ inStockOnly: e.target.checked ? true : undefined })
            }
            className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
          />
          In stock only
        </label>

        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { label: 'Under $150', max: 14999, min: undefined },
            { label: '$150–$300', min: 15000, max: 30000 },
            { label: '$300+', min: 30001, max: undefined },
          ].map((preset) => {
            const active =
              initialFilters.minPriceCents === preset.min &&
              initialFilters.maxPriceCents === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  applyFilters(
                    active
                      ? { minPriceCents: undefined, maxPriceCents: undefined }
                      : { minPriceCents: preset.min, maxPriceCents: preset.max },
                  )
                }
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                  active
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {facets && facets.priceRangeCents.max > 0 ? (
          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            Range: {formatMoney(facets.priceRangeCents.min, 'USD')} –{' '}
            {formatMoney(facets.priceRangeCents.max, 'USD')}
          </p>
        ) : null}
      </div>

      <div className="border-t border-[var(--border-hairline)] pt-5">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Minimum Rating
        </h2>
        <div className="mt-2.5 flex gap-2">
          {[4, 4.5].map((rating) => {
            const active = initialFilters.minRating === rating;
            return (
              <button
                key={rating}
                type="button"
                onClick={() =>
                  applyFilters({ minRating: active ? undefined : rating })
                }
                className={`rounded-md border px-2.5 py-1 font-mono text-xs ${
                  active
                    ? 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                ★ {rating}+
              </button>
            );
          })}
        </div>
      </div>

      <Button
        variant="secondary"
        size="sm"
        onClick={resetFilters}
        className="w-full"
      >
        Reset All Filters
      </Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
        <div>
          <div className="flex items-center gap-2">
            <Badge tone="neutral">
              ENGINE: {initialResult.searchEngine.toUpperCase()}
            </Badge>
            {initialFilters.q ? (
              <Badge tone="accent">QUERY: {initialFilters.q}</Badge>
            ) : null}
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            Hardware Catalog
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setFiltersOpenMobile((prev) => !prev)}
            className="lg:hidden"
          >
            {filtersOpenMobile ? 'Hide Filters' : 'Filters'}
          </Button>

          <label htmlFor="sort-select" className="sr-only">
            Sort products
          </label>
          <select
            id="sort-select"
            value={initialFilters.sort}
            onChange={(e) => applyFilters({ sort: e.target.value })}
            className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="relevance">Sort: Relevance</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {filtersOpenMobile ? (
        <Card className="mt-6 p-5 lg:hidden">{filterSidebar}</Card>
      ) : null}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">
          <Card className="sticky top-24 p-5">{filterSidebar}</Card>
        </aside>

        <div className="lg:col-span-9">
          {items.length === 0 ? (
            <Card className="flex flex-col items-center justify-center p-12 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                No Matching Hardware
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">
                No products matched your active filters
              </h2>
              <p className="mt-2 max-w-[44ch] text-sm text-[var(--text-secondary)]">
                Try clearing a price ceiling, category constraint, or search
                term to view all curated hardware.
              </p>
              <Button variant="primary" className="mt-6" onClick={resetFilters}>
                Clear Filters
              </Button>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {loadError ? (
                <p
                  role="alert"
                  className="mt-6 text-center text-sm text-[var(--status-danger)]"
                >
                  {loadError}
                </p>
              ) : null}

              {nextCursor ? (
                <div className="mt-10 flex justify-center">
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore ? 'Loading...' : 'Load More Hardware'}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
