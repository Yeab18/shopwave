import type { Metadata } from 'next';
import {
  getCategoryTree,
  searchCatalog,
  type CategoryNode,
  type ListProductsResult,
} from '@shopwave/modules';
import { Card } from '@shopwave/ui';
import { CatalogExplorer } from '@/components/catalog-explorer';
import { StorefrontHeader } from '@/components/storefront-header';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hardware Catalog — Shopwave',
  description:
    'Browse CNC mechanical keyboards, walnut monitor architecture, asymmetric lighting, and desktop audio hardware.',
};

type RawSearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickFirst(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: RawSearchParams;
}) {
  const raw = await searchParams;
  const q = pickFirst(raw.q);
  const category = pickFirst(raw.category);
  const brand = pickFirst(raw.brand);
  const minPriceRaw = pickFirst(raw.minPriceCents);
  const maxPriceRaw = pickFirst(raw.maxPriceCents);
  const inStockOnly = pickFirst(raw.inStockOnly) === 'true';
  const minRatingRaw = pickFirst(raw.minRating);
  const sort = pickFirst(raw.sort) ?? (q ? 'relevance' : 'newest');

  const filters = {
    q,
    category,
    brand,
    minPriceCents: minPriceRaw ? Number(minPriceRaw) : undefined,
    maxPriceCents: maxPriceRaw ? Number(maxPriceRaw) : undefined,
    inStockOnly: inStockOnly || undefined,
    minRating: minRatingRaw ? Number(minRatingRaw) : undefined,
    sort,
  };

  let result: ListProductsResult | null = null;
  let categories: CategoryNode[] = [];
  let dbUnavailable = false;

  try {
    [result, categories] = await Promise.all([
      searchCatalog({
        ...filters,
        sort: sort as 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'rating',
      }),
      getCategoryTree(),
    ]);
  } catch {
    dbUnavailable = true;
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: '/' },
      { '@type': 'ListItem', position: 2, name: 'Hardware', item: '/products' },
    ],
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <StorefrontHeader initialQuery={q ?? ''} />
      <main id="main-content">
        {dbUnavailable || !result ? (
          <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-8">
            <Card className="p-8 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Catalog Offline
              </p>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                Database connection unavailable
              </h1>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Start PostgreSQL (`docker compose up -d`), run `npm run
                db:migrate` and `npm run db:seed`, then reload this page.
              </p>
            </Card>
          </div>
        ) : (
          <CatalogExplorer
            initialResult={result}
            categories={categories}
            initialFilters={filters}
          />
        )}
      </main>
    </div>
  );
}
