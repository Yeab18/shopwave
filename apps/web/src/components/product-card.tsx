import Image from 'next/image';
import Link from 'next/link';
import type { ProductCardDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Card } from '@shopwave/ui';

function stockTone(status: ProductCardDto['stockStatus']) {
  switch (status) {
    case 'in_stock':
      return 'success' as const;
    case 'low_stock':
      return 'warning' as const;
    case 'out_of_stock':
      return 'danger' as const;
  }
}

function stockLabel(status: ProductCardDto['stockStatus'], count: number) {
  switch (status) {
    case 'in_stock':
      return `${count} in stock`;
    case 'low_stock':
      return `Low stock (${count})`;
    case 'out_of_stock':
      return 'Out of stock';
  }
}

export function ProductCard({ product }: { product: ProductCardDto }) {
  const currency = (product.currency as CurrencyCode) ?? 'USD';

  return (
    <Card className="group flex flex-col overflow-hidden transition-colors hover:border-[var(--border-strong)]">
      <Link
        href={`/products/${product.slug}`}
        className="block aspect-[4/3] w-full overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
      >
        {product.primaryImage ? (
          <Image
            src={product.primaryImage.url}
            alt={product.primaryImage.alt}
            width={800}
            height={600}
            className="motion-surface h-full w-full object-cover group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-mono text-xs text-[var(--text-muted)]">
            {product.defaultSku ?? 'HARDWARE'}
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {product.brand}
            </span>
            <Badge tone={stockTone(product.stockStatus)}>
              {stockLabel(product.stockStatus, product.availableStock)}
            </Badge>
          </div>

          <Link href={`/products/${product.slug}`} className="mt-2.5 block">
            <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)] group-hover:text-[var(--accent-primary)]">
              {product.title}
            </h3>
          </Link>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {product.description}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[var(--border-hairline)] pt-4">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
              {formatMoney(product.priceCents, currency)}
            </span>
            {product.compareAtCents ? (
              <span className="font-mono text-xs tabular-nums text-[var(--text-muted)] line-through">
                {formatMoney(product.compareAtCents, currency)}
              </span>
            ) : null}
          </div>

          {product.ratingAvg > 0 ? (
            <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              ★ {product.ratingAvg.toFixed(1)} ({product.reviewCount})
            </span>
          ) : (
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              New
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
