import { formatMoney } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { ThemeToggle } from '@/components/theme-toggle';

const FEATURED_DROPS = [
  {
    sku: 'KUR-65-OBS-TAC',
    title: 'Kuro 65 Anodized Keyboard',
    brand: 'Kuro Hardware',
    spec: '6063 CNC Aluminum · QMK/VIA',
    priceCents: 24900,
    stock: 28,
  },
  {
    sku: 'ATL-SHF-WAL-110',
    title: 'Monolith Walnut Monitor Shelf',
    brand: 'Atelier Desk',
    spec: '110cm Dual Display · 3mm Steel',
    priceCents: 18500,
    stock: 19,
  },
  {
    sku: 'LUM-BAR-GRY-01',
    title: 'Halo Asymmetric Light Bar',
    brand: 'LumenLab',
    spec: 'CRI 97+ Optics · Wireless Puck',
    priceCents: 12900,
    stock: 42,
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]"
            />
            <span className="font-mono text-sm font-semibold tracking-tight">
              SHOPWAVE
            </span>
            <Badge tone="neutral" className="hidden sm:inline-flex">
              PHASE 0 · FOUNDATION
            </Badge>
          </div>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-sm text-[var(--text-secondary)] md:flex"
          >
            <a
              href="#catalog-preview"
              className="hover:text-[var(--text-primary)]"
            >
              Hardware
            </a>
            <a href="/api/docs" className="hover:text-[var(--text-primary)]">
              API Spec
            </a>
            <a
              href="/api/v1/health"
              className="hover:text-[var(--text-primary)]"
            >
              Health
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="primary" size="sm">
              Cart (0)
            </Button>
          </div>
        </div>
      </header>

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
              <a
                href="#catalog-preview"
                className="motion-surface inline-flex h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-6 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)]"
              >
                Explore Hardware
              </a>
              <a
                href="/api/docs"
                className="motion-surface inline-flex h-11 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 font-mono text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                GET /api/docs
              </a>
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
              <Badge tone="success">28 IN STOCK</Badge>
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
          </Card>
        </section>

        <section
          id="catalog-preview"
          className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                  Seeded Catalog Preview
                </p>
                <h2 className="mt-1 text-2xl font-semibold tracking-tight">
                  Benchmarked Hardware Lineup
                </h2>
              </div>
              <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                13 Domain Modules · Strict Boundaries
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {FEATURED_DROPS.map((item) => (
                <Card key={item.sku} className="flex flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {item.sku}
                      </span>
                      <Badge tone="neutral">{item.stock} avail</Badge>
                    </div>
                    <h3 className="mt-3 text-base font-semibold tracking-tight">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {item.brand} · {item.spec}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
                    <span className="font-mono text-base font-semibold tabular-nums">
                      {formatMoney(item.priceCents, 'USD')}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-primary)]">
                      Phase 1 Catalog →
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
