'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { ProductDetailDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from './shop-provider';

export function ProductDetailView({ product }: { product: ProductDetailDto }) {
  const { addToCart } = useShop();
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id ?? '',
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [adding, setAdding] = useState(false);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];

  const activeImage = product.images[activeImageIdx] ?? product.images[0];
  const currency = (selectedVariant?.currency as CurrencyCode) ?? 'USD';

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8 sm:py-12">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--text-muted)]"
      >
        <Link href="/" className="hover:text-[var(--text-primary)]">
          Home
        </Link>
        <span>/</span>
        <Link href="/products" className="hover:text-[var(--text-primary)]">
          Hardware
        </Link>
        {product.categories[0] ? (
          <>
            <span>/</span>
            <Link
              href={`/products?category=${product.categories[0].slug}`}
              className="hover:text-[var(--text-primary)]"
            >
              {product.categories[0].name}
            </Link>
          </>
        ) : null}
        <span>/</span>
        <span className="text-[var(--text-primary)]">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-4 lg:col-span-7">
          <Card className="overflow-hidden bg-[var(--bg-subtle)]">
            <div className="aspect-[4/3] w-full">
              {activeImage ? (
                <Image
                  src={activeImage.url}
                  alt={activeImage.alt}
                  width={800}
                  height={600}
                  priority
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono text-sm text-[var(--text-muted)]">
                  {selectedVariant?.sku ?? product.slug}
                </div>
              )}
            </div>
          </Card>

          {product.images.length > 1 ? (
            <div className="flex gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`h-20 w-24 overflow-hidden rounded-md border ${
                    idx === activeImageIdx
                      ? 'border-[var(--accent-primary)]'
                      : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <Image
                    src={img.url}
                    alt={img.alt}
                    width={160}
                    height={120}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                {product.brand}
                {product.vendor ? ` · Sold by ${product.vendor.name}` : ''}
              </span>
              {selectedVariant ? (
                <Badge
                  tone={
                    selectedVariant.stockStatus === 'in_stock'
                      ? 'success'
                      : selectedVariant.stockStatus === 'low_stock'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {selectedVariant.stockStatus === 'in_stock'
                    ? `${selectedVariant.availableStock} IN STOCK`
                    : selectedVariant.stockStatus === 'low_stock'
                      ? `LOW STOCK (${selectedVariant.availableStock})`
                      : 'OUT OF STOCK'}
                </Badge>
              ) : null}
            </div>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {product.title}
            </h1>

            {selectedVariant ? (
              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono text-2xl font-semibold tabular-nums">
                  {formatMoney(selectedVariant.priceCents, currency)}
                </span>
                {selectedVariant.compareAtCents ? (
                  <span className="font-mono text-sm tabular-nums text-[var(--text-muted)] line-through">
                    {formatMoney(selectedVariant.compareAtCents, currency)}
                  </span>
                ) : null}
              </div>
            ) : null}

            <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-[var(--text-secondary)]">
              {product.description}
            </p>
          </div>

          {product.variants.length > 0 ? (
            <div className="border-t border-[var(--border-hairline)] pt-5">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Configuration / Variant
              </p>
              <div
                role="radiogroup"
                aria-label="Product variants"
                className="mt-3 grid grid-cols-1 gap-2.5"
              >
                {product.variants.map((variant) => {
                  const active = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors ${
                        active
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/5'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {variant.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          SKU: {variant.sku}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold tabular-nums">
                          {formatMoney(
                            variant.priceCents,
                            (variant.currency as CurrencyCode) ?? 'USD',
                          )}
                        </p>
                        <p className="font-mono text-[11px] text-[var(--text-muted)]">
                          {variant.availableStock > 0
                            ? `${variant.availableStock} avail`
                            : 'Sold out'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={
                adding || !selectedVariant || selectedVariant.availableStock <= 0
              }
              onClick={async () => {
                if (!selectedVariant) return;
                setAdding(true);
                await addToCart(selectedVariant.id, 1);
                setAdding(false);
              }}
            >
              {adding
                ? 'Adding...'
                : selectedVariant && selectedVariant.availableStock > 0
                  ? 'Add to Cart'
                  : 'Currently Out of Stock'}
            </Button>
          </div>

          {selectedVariant ? (
            <Card className="p-4">
              <h2 className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Technical Specifications
              </h2>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between border-b border-[var(--border-hairline)] pb-2">
                  <dt className="text-[var(--text-secondary)]">SKU</dt>
                  <dd className="font-mono">{selectedVariant.sku}</dd>
                </div>
                {Object.entries(selectedVariant.attributes).map(([k, val]) => (
                  <div
                    key={k}
                    className="flex justify-between border-b border-[var(--border-hairline)] pb-2 capitalize"
                  >
                    <dt className="text-[var(--text-secondary)]">{k}</dt>
                    <dd className="font-mono">{val}</dd>
                  </div>
                ))}
                {selectedVariant.weightGrams ? (
                  <div className="flex justify-between pt-1">
                    <dt className="text-[var(--text-secondary)]">Weight</dt>
                    <dd className="font-mono tabular-nums">
                      {selectedVariant.weightGrams} g
                    </dd>
                  </div>
                ) : null}
              </dl>
            </Card>
          ) : null}
        </div>
      </div>

      {product.reviews.length > 0 ? (
        <section className="mt-16 border-t border-[var(--border-hairline)] pt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">
              Verified Reviews ({product.reviewCount})
            </h2>
            <span className="font-mono text-sm tabular-nums">
              ★ {product.ratingAvg.toFixed(1)} / 5.0
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            {product.reviews.map((review) => (
              <Card key={review.id} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[var(--accent-primary)]">
                    ★ {review.rating}.0
                  </span>
                  {review.isVerified ? (
                    <Badge tone="success">Verified Purchase</Badge>
                  ) : null}
                </div>
                <h3 className="mt-3 text-sm font-semibold">{review.title}</h3>
                <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-[var(--text-secondary)]">
                  {review.body}
                </p>
                <p className="mt-3 font-mono text-[11px] text-[var(--text-muted)]">
                  {review.authorName}
                </p>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
