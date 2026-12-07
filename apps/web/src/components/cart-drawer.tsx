'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button } from '@shopwave/ui';
import { useShop } from './shop-provider';

export function CartDrawer() {
  const {
    cart,
    drawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeLine,
    applyDiscount,
    clearDiscount,
  } = useShop();

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [liveStatus, setLiveStatus] = useState('');

  useEffect(() => {
    if (drawerOpen) {
      lastFocusedRef.current = document.activeElement as HTMLElement | null;
      closeButtonRef.current?.focus();
    } else if (lastFocusedRef.current) {
      lastFocusedRef.current.focus();
      lastFocusedRef.current = null;
    }
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  useEffect(() => {
    if (cart) {
      setLiveStatus(`Cart updated: ${cart.itemCount} items`);
    }
  }, [cart]);

  if (!drawerOpen) return null;

  const currency = (cart?.currency as CurrencyCode) ?? 'USD';
  const threshold = cart?.totals.freeShippingThresholdCents ?? 15000;
  const remaining = cart?.freeShippingRemainingCents ?? threshold;
  const progressPct = Math.min(
    100,
    Math.round(((threshold - remaining) / threshold) * 100),
  );

  async function handleApplyPromo(e: React.FormEvent) {
    e.preventDefault();
    if (!promoCode.trim()) return;
    await applyDiscount(promoCode.trim());
    setPromoCode('');
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        aria-hidden="true"
        onClick={() => setDrawerOpen(false)}
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Cart"
        style={{ boxShadow: 'var(--shadow-popover)' }}
        className="motion-surface relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-hairline)] bg-[var(--bg-surface)]"
      >
        <div className="sr-only" aria-live="polite">
          {liveStatus}
        </div>

        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight">Your Cart</h2>
            <Badge tone="neutral">{cart?.itemCount ?? 0}</Badge>
          </div>
          <Button
            ref={closeButtonRef}
            variant="ghost"
            size="sm"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close cart drawer"
          >
            Close
          </Button>
        </div>

        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3">
          <p className="font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
            {remaining === 0
              ? 'Free shipping unlocked.'
              : `${formatMoney(remaining, currency)} away from free shipping`}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
            <div
              className="h-full bg-[var(--accent-primary)] transition-transform duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!cart || cart.lines.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <p className="font-mono text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Cart Empty
              </p>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Explore precision keyboards, walnut risers, and desktop audio.
              </p>
              <Link
                href="/products"
                onClick={() => setDrawerOpen(false)}
                className="mt-5 inline-flex h-9 items-center rounded-md bg-[var(--accent-primary)] px-4 text-xs font-medium text-[var(--accent-foreground)]"
              >
                Browse Hardware
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {cart.lines.map((line) => (
                <li key={line.id} className="py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/products/${line.productSlug}`}
                        onClick={() => setDrawerOpen(false)}
                        className="block truncate text-sm font-medium hover:text-[var(--accent-primary)]"
                      >
                        {line.productTitle}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {line.variantTitle} · {line.sku}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {line.priceChanged ? (
                          <Badge tone="warning">Price updated</Badge>
                        ) : null}
                        {line.outOfStock ? (
                          <Badge tone="danger">Out of stock</Badge>
                        ) : line.lowStock ? (
                          <Badge tone="warning">
                            Low stock ({line.availableStock})
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                      {formatMoney(
                        line.lineTotalCents,
                        (line.currency as CurrencyCode) ?? 'USD',
                      )}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-md border border-[var(--border-hairline)]">
                      <button
                        type="button"
                        onClick={() =>
                          void updateQuantity(line.id, line.quantity - 1)
                        }
                        aria-label={`Decrease quantity for ${line.productTitle}`}
                        className="h-7 w-7 font-mono text-sm hover:bg-[var(--bg-subtle)]"
                      >
                        −
                      </button>
                      <span className="w-8 text-center font-mono text-xs tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void updateQuantity(line.id, line.quantity + 1)
                        }
                        aria-label={`Increase quantity for ${line.productTitle}`}
                        className="h-7 w-7 font-mono text-sm hover:bg-[var(--bg-subtle)]"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void removeLine(line.id)}
                      className="font-mono text-[11px] text-[var(--text-muted)] hover:text-[var(--status-danger)]"
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart && cart.lines.length > 0 ? (
          <div className="border-t border-[var(--border-hairline)] p-5 space-y-4">
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <label htmlFor="drawer-promo" className="sr-only">
                Discount code
              </label>
              <input
                id="drawer-promo"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Promo code (e.g. DESK10)"
                className="h-9 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs uppercase placeholder:normal-case focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <Button type="submit" variant="secondary" size="sm">
                Apply
              </Button>
            </form>

            {cart.discountCode ? (
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[var(--status-success)]">
                  Code {cart.discountCode} applied
                </span>
                <button
                  type="button"
                  onClick={() => void clearDiscount()}
                  className="font-mono text-[11px] text-[var(--text-muted)] hover:underline"
                >
                  Clear
                </button>
              </div>
            ) : null}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[var(--text-secondary)]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(cart.totals.subtotalCents, currency)}
                </span>
              </div>
              {cart.totals.discountCents > 0 ? (
                <div className="flex justify-between text-[var(--status-success)]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(cart.totals.discountCents, currency)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between font-semibold">
                <span>Estimated Subtotal</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(
                    cart.totals.subtotalCents - cart.totals.discountCents,
                    currency,
                  )}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/cart"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium hover:border-[var(--border-strong)]"
              >
                View Full Cart
              </Link>
              <Link
                href="/checkout"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[var(--accent-primary)] text-xs font-medium text-[var(--accent-foreground)] hover:bg-[var(--accent-hover)]"
              >
                Checkout →
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
