'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

export default function CartPage() {
  const {
    user,
    cart,
    updateQuantity,
    removeLine,
    moveLineToWishlist,
    applyDiscount,
    clearDiscount,
  } = useShop();
  const [promoCode, setPromoCode] = useState('');

  const currency = (cart?.currency as CurrencyCode) ?? 'USD';
  const threshold = cart?.totals.freeShippingThresholdCents ?? 15000;
  const remaining = cart?.freeShippingRemainingCents ?? threshold;
  const progressPct = Math.min(
    100,
    Math.round(((threshold - remaining) / threshold) * 100),
  );

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main
        id="main-content"
        className="mx-auto max-w-[1400px] px-4 py-10 sm:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Server-Authoritative Cart
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Shopping Cart ({cart?.itemCount ?? 0})
            </h1>
          </div>
          <Link
            href="/products"
            className="font-mono text-xs text-[var(--accent-primary)] hover:underline"
          >
            Continue Shopping →
          </Link>
        </div>

        {!cart || cart.lines.length === 0 ? (
          <Card className="mt-8 p-12 text-center">
            <h2 className="text-xl font-semibold tracking-tight">
              Your cart is empty
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Browse curated mechanical keyboards, walnut monitor stands, and
              desktop audio tools.
            </p>
            <Link
              href="/products"
              className="mt-6 inline-flex h-10 items-center rounded-md bg-[var(--accent-primary)] px-5 text-xs font-medium text-[var(--accent-foreground)]"
            >
              Explore Hardware
            </Link>
          </Card>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <Card className="p-4">
                <p className="font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                  {remaining === 0
                    ? 'Free shipping threshold reached.'
                    : `Add ${formatMoney(remaining, currency)} more for free shipping`}
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full bg-[var(--accent-primary)]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </Card>

              {cart.hasBlockingIssues ? (
                <div
                  role="alert"
                  className="rounded-lg border border-[var(--status-danger)]/40 bg-red-500/10 p-4 text-sm text-[var(--status-danger)]"
                >
                  One or more items have stock changes or are out of stock.
                  Adjust quantities or remove unavailable lines before checkout.
                </div>
              ) : null}

              <Card className="divide-y divide-[var(--border-hairline)]">
                {cart.lines.map((line) => (
                  <div
                    key={line.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-4">
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                        {line.imageUrl ? (
                          <Image
                            src={line.imageUrl}
                            alt={line.productTitle}
                            width={160}
                            height={120}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>

                      <div>
                        <Link
                          href={`/products/${line.productSlug}`}
                          className="text-base font-semibold hover:text-[var(--accent-primary)]"
                        >
                          {line.productTitle}
                        </Link>
                        <p className="mt-0.5 font-mono text-xs text-[var(--text-muted)]">
                          {line.variantTitle} · {line.sku}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {line.priceChanged ? (
                            <Badge tone="warning">
                              Price changed (was{' '}
                              {formatMoney(
                                line.unitPriceSnapshotCents,
                                (line.currency as CurrencyCode) ?? 'USD',
                              )}
                              )
                            </Badge>
                          ) : null}
                          {line.outOfStock ? (
                            <Badge tone="danger">Out of stock</Badge>
                          ) : line.lowStock ? (
                            <Badge tone="warning">
                              Only {line.availableStock} left
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                      <div className="inline-flex items-center rounded-md border border-[var(--border-hairline)]">
                        <button
                          type="button"
                          onClick={() =>
                            void updateQuantity(line.id, line.quantity - 1)
                          }
                          aria-label={`Decrease quantity for ${line.productTitle}`}
                          className="h-8 w-8 font-mono text-sm hover:bg-[var(--bg-subtle)]"
                        >
                          −
                        </button>
                        <span className="w-9 text-center font-mono text-xs tabular-nums">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void updateQuantity(line.id, line.quantity + 1)
                          }
                          aria-label={`Increase quantity for ${line.productTitle}`}
                          className="h-8 w-8 font-mono text-sm hover:bg-[var(--bg-subtle)]"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="font-mono text-base font-semibold tabular-nums">
                          {formatMoney(
                            line.lineTotalCents,
                            (line.currency as CurrencyCode) ?? 'USD',
                          )}
                        </p>
                        <div className="mt-1 flex items-center gap-3 font-mono text-[11px]">
                          {user ? (
                            <button
                              type="button"
                              onClick={() => void moveLineToWishlist(line.id)}
                              className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
                            >
                              Save for later
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void removeLine(line.id)}
                            className="text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </Card>
            </div>

            <aside className="lg:col-span-4">
              <Card className="sticky top-24 p-6 space-y-5">
                <h2 className="text-lg font-semibold tracking-tight">
                  Order Summary
                </h2>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!promoCode.trim()) return;
                    await applyDiscount(promoCode.trim());
                    setPromoCode('');
                  }}
                  className="flex gap-2"
                >
                  <label htmlFor="cart-promo" className="sr-only">
                    Discount code
                  </label>
                  <input
                    id="cart-promo"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Promo code (DESK10)"
                    className="h-9 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs uppercase placeholder:normal-case focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    Apply
                  </Button>
                </form>

                {cart.discountCode ? (
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[var(--status-success)]">
                      Active code: {cart.discountCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => void clearDiscount()}
                      className="font-mono text-[11px] text-[var(--text-muted)] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : null}

                {cart.discountError ? (
                  <p className="text-xs text-[var(--status-warning)]">
                    {cart.discountError}
                  </p>
                ) : null}

                <dl className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Subtotal</dt>
                    <dd className="font-mono tabular-nums">
                      {formatMoney(cart.totals.subtotalCents, currency)}
                    </dd>
                  </div>
                  {cart.totals.discountCents > 0 ? (
                    <div className="flex justify-between text-[var(--status-success)]">
                      <dt>Discount</dt>
                      <dd className="font-mono tabular-nums">
                        -{formatMoney(cart.totals.discountCents, currency)}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">
                      Est. Shipping
                    </dt>
                    <dd className="font-mono tabular-nums">
                      {cart.totals.shippingCents === 0
                        ? 'FREE'
                        : formatMoney(cart.totals.shippingCents, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Est. Tax</dt>
                    <dd className="font-mono tabular-nums">
                      {formatMoney(cart.totals.taxCents, currency)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[var(--border-hairline)] pt-3 text-base font-semibold">
                    <dt>Estimated Total</dt>
                    <dd className="font-mono tabular-nums">
                      {formatMoney(cart.totals.totalCents, currency)}
                    </dd>
                  </div>
                </dl>

                {cart.hasBlockingIssues ? (
                  <Button variant="primary" size="lg" className="w-full" disabled>
                    Resolve Stock Issues First
                  </Button>
                ) : (
                  <Link
                    href="/checkout"
                    className="inline-flex h-11 w-full items-center justify-center rounded-md bg-[var(--accent-primary)] px-6 text-sm font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
                  >
                    Proceed to Checkout →
                  </Link>
                )}
              </Card>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
