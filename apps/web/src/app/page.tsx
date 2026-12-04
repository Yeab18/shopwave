import Link from 'next/link';
import {
  getCategoryTree,
  listCatalogProducts,
  type CategoryNode,
  type ProductCardDto,
} from '@shopwave/modules';
import { formatMoney } from '@shopwave/shared';
import { Badge, Card } from '@shopwave/ui';
import { ProductCard } from '@/components/product-card';
import { StorefrontHeader } from '@/components/storefront-header';

const FALLBACK_DROPS: ProductCardDto[] = [
  {
    id: 'fallback-kuro-65',
    slug: 'kuro-65-anodized-keyboard',
    title: 'Kuro 65 Anodized Mechanical Keyboard',
    brand: 'Kuro Hardware',
    description:
      'CNC-milled 6063 aluminum chassis, FR4 plate, hot-swap PCB with QMK/VIA support, and custom lubricated tactile switches.',
    tags: ['mechanical', '65%', 'aluminum'],
    ratingAvg: 4.9,
    reviewCount: 2,
    primaryImage: {
      url: '/images/products/kuro-65.svg',
      alt: 'Kuro 65 Anodized Mechanical Keyboard',
    },
    priceCents: 24900,
    compareAtCents: 27900,
    currency: 'USD',
    defaultVariantId: null,
    defaultSku: 'KUR-65-OBS-TAC',
    availableStock: 32,
    stockStatus: 'in_stock',
    categories: [{ slug: 'mechanical-keyboards', name: 'Mechanical Keyboards' }],
  },
  {
    id: 'fallback-monolith-shelf',
    slug: 'monolith-walnut-monitor-shelf',
    title: 'Monolith Walnut & Steel Monitor Shelf',
    brand: 'Atelier Desk',
    description:
      'Solid American walnut deck over powder-coated 3mm steel legs with integrated MagSafe puck channel and rear cable lip.',
    tags: ['walnut', 'ergonomic'],
    ratingAvg: 4.7,
    reviewCount: 1,
    primaryImage: {
      url: '/images/products/monolith-shelf.svg',
      alt: 'Monolith Walnut & Steel Monitor Shelf',
    },
    priceCents: 18500,
    compareAtCents: null,
    currency: 'USD',
    defaultVariantId: null,
    defaultSku: 'ATL-SHF-WAL-110',
    availableStock: 19,
    stockStatus: 'in_stock',
    categories: [{ slug: 'desk-architecture', name: 'Desk Architecture' }],
  },
  {
    id: 'fallback-halo-bar',
    slug: 'halo-asymmetric-light-bar',
    title: 'Halo Asymmetric Monitor Light Bar',
    brand: 'LumenLab',
    description:
      'CRI 97+ glare-free asymmetric optics with wireless rotary dimmer puck and auto-ambient lux calibration.',
    tags: ['lighting', 'cri-97'],
    ratingAvg: 4.8,
    reviewCount: 1,
    primaryImage: {
      url: '/images/products/halo-light-bar.svg',
      alt: 'Halo Asymmetric Monitor Light Bar',
    },
    priceCents: 12900,
    compareAtCents: 14900,
    currency: 'USD',
    defaultVariantId: null,
    defaultSku: 'LUM-BAR-GRY-01',
    availableStock: 42,
    stockStatus: 'in_stock',
    categories: [{ slug: 'task-lighting', name: 'Task Lighting' }],
  },
];

export default async function HomePage() {
  let featuredProducts: ProductCardDto[] = FALLBACK_DROPS;
  let categories: CategoryNode[] = [];

  if (process.env.DATABASE_URL) {
    try {
      const [catalog, tree] = await Promise.all([
        listCatalogProducts({ limit: 3, sort: 'newest' }),
        getCategoryTree(),
      ]);
      if (catalog.items.length > 0) {
        featuredProducts = catalog.items;
      }
      categories = tree;
    } catch {
      // Graceful degradation when PostgreSQL is offline during static build
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />

      <main id="main-content">
        <section className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-10 px-4 py-14 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <Badge tone="accent">CURATED TECH &amp; DESK ARCHITECTURE</Badge>

            <h1 className="text-4xl font-semibold tracking-tighter text-[var(--text-primary)] sm:text-5xl lg:text-6xl lg:leading-[1.05]">
              Precision tools for focused desks.
            </h1>

            <p className="max-w-[58ch] text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              CNC-machined mechanical keyboards, solid walnut monitor risers,
              and glare-free asymmetric lighting — backed by transactional
              inventory locks and idempotent Stripe checkout.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/products"
                className="motion-surface inline-flex h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-6 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
              >
                Browse All Hardware
              </Link>
              <Link
                href="/api/docs"
                className="motion-surface inline-flex h-11 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 font-mono text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                GET /api/docs
              </Link>
            </div>
          </div>

          <Card className="p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Featured Studio Release
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight">
                  Kuro 65 Anodized Edition
                </h2>
              </div>
              <Badge tone="success">IN STOCK</Badge>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                <dt className="text-[var(--text-secondary)]">SKU</dt>
                <dd className="font-mono text-xs">KUR-65-OBS-TAC</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                <dt className="text-[var(--text-secondary)]">Enclosure</dt>
                <dd>6063 CNC Aluminum</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-2.5">
                <dt className="text-[var(--text-secondary)]">Vendor</dt>
                <dd>Kuro Hardware</dd>
              </div>
              <div className="flex items-center justify-between pt-1">
                <dt className="text-[var(--text-secondary)]">Unit Price</dt>
                <dd className="font-mono text-lg font-semibold tabular-nums">
                  {formatMoney(24900, 'USD')}
                </dd>
              </div>
            </dl>

            <div className="mt-5 pt-4 border-t border-[var(--border-hairline)]">
              <Link
                href="/products/kuro-65-anodized-keyboard"
                className="font-mono text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                Inspect variants &amp; live inventory →
              </Link>
            </div>
          </Card>
        </section>

        {categories.length > 0 ? (
          <section className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?category=${cat.slug}`}
                    className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{cat.name}</span>
                      <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                        {cat.productCount}
                      </span>
                    </div>
                    {cat.description ? (
                      <p className="mt-1.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {cat.description}
                      </p>
                    ) : null}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ) : null}

        <section
          id="catalog-preview"
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  Curated Lineup
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                  Benchmarked Hardware Drops
                </h2>
              </div>
              <Link
                href="/products"
                className="font-mono text-xs font-medium text-[var(--accent-primary)] hover:underline"
              >
                View full catalog →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {featuredProducts.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
