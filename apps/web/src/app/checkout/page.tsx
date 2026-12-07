'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CheckoutSessionDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

export default function CheckoutPage() {
  const router = useRouter();
  const { user, cart, refreshAll } = useShop();

  const [step, setStep] = useState<'shipping' | 'payment'>('shipping');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('US');
  const [phone, setPhone] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState('');

  const [checkoutSession, setCheckoutSession] =
    useState<CheckoutSessionDto | null>(null);
  const [simulatedPayment, setSimulatedPayment] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIdempotencyKey(crypto.randomUUID());
  }, []);

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
    if (user?.name && !fullName) setFullName(user.name);
  }, [user, email, fullName]);

  const currency = (cart?.currency as CurrencyCode) ?? 'USD';

  async function handleStartCheckout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey || crypto.randomUUID(),
        },
        body: JSON.stringify({
          email,
          discountCode: promoInput.trim() || undefined,
          shippingAddress: {
            fullName,
            line1,
            line2: line2 || undefined,
            city,
            state: state || undefined,
            postalCode,
            country,
            phone: phone || undefined,
          },
        }),
      });
      const data = (await res.json()) as {
        checkoutSession?: CheckoutSessionDto;
        simulatedPayment?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.checkoutSession) {
        setError(data.error?.message ?? 'Could not reserve stock for checkout');
        return;
      }
      setCheckoutSession(data.checkoutSession);
      setSimulatedPayment(Boolean(data.simulatedPayment));
      setStep('payment');
    } catch {
      setError('Network error while starting checkout');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecalculateQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!checkoutSession) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/v1/checkout/${checkoutSession.id}/quote`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            discountCode: promoInput.trim() || null,
          }),
        },
      );
      const data = (await res.json()) as {
        checkoutSession?: CheckoutSessionDto;
        error?: { message?: string };
      };
      if (!res.ok || !data.checkoutSession) {
        setError(data.error?.message ?? 'Could not apply discount code');
        return;
      }
      setCheckoutSession(data.checkoutSession);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmTestPayment() {
    if (!checkoutSession) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/v1/checkout/${checkoutSession.id}/confirm-test`,
        { method: 'POST' },
      );
      const data = (await res.json()) as {
        orderId?: string | null;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Payment confirmation failed');
        return;
      }
      await refreshAll();
      router.push(
        `/orders/confirmation?checkoutId=${encodeURIComponent(checkoutSession.id)}`,
      );
    } catch {
      setError('Network error confirming payment');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main
        id="main-content"
        className="mx-auto max-w-[1400px] px-4 py-10 sm:px-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone={step === 'shipping' ? 'accent' : 'success'}>
                1. CONTACT &amp; SHIPPING
              </Badge>
              <Badge tone={step === 'payment' ? 'accent' : 'neutral'}>
                2. RESERVE &amp; PAY
              </Badge>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              Checkout
            </h1>
          </div>

          <Link
            href="/cart"
            className="font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            ← Back to Cart
          </Link>
        </div>

        {(!cart || cart.lines.length === 0) && !checkoutSession ? (
          <Card className="mt-8 p-10 text-center">
            <h2 className="text-xl font-semibold tracking-tight">
              Your cart is empty
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Add hardware items to your cart before starting checkout.
            </p>
            <Link
              href="/products"
              className="mt-5 inline-flex h-10 items-center rounded-md bg-[var(--accent-primary)] px-5 text-xs font-medium text-[var(--accent-foreground)]"
            >
              Browse Hardware
            </Link>
          </Card>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              {step === 'shipping' ? (
                <Card className="p-6 sm:p-8">
                  <h2 className="text-lg font-semibold tracking-tight">
                    Contact &amp; Shipping Address
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Proceeding reserves your inventory atomically for 15 minutes
                    and locks your server-side quote.
                  </p>

                  <form onSubmit={handleStartCheckout} className="mt-6 space-y-4">
                    <div>
                      <label
                        htmlFor="chk-email"
                        className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                      >
                        Receipt Email
                      </label>
                      <input
                        id="chk-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="chk-name"
                          className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Full Name
                        </label>
                        <input
                          id="chk-name"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="chk-phone"
                          className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Phone (Optional)
                        </label>
                        <input
                          id="chk-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="chk-line1"
                        className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                      >
                        Address Line 1
                      </label>
                      <input
                        id="chk-line1"
                        type="text"
                        required
                        value={line1}
                        onChange={(e) => setLine1(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="chk-line2"
                        className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                      >
                        Apartment / Suite (Optional)
                      </label>
                      <input
                        id="chk-line2"
                        type="text"
                        value={line2}
                        onChange={(e) => setLine2(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div className="col-span-2 sm:col-span-1">
                        <label
                          htmlFor="chk-city"
                          className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          City
                        </label>
                        <input
                          id="chk-city"
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="chk-state"
                          className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          State
                        </label>
                        <input
                          id="chk-state"
                          type="text"
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="chk-zip"
                          className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Postal Code
                        </label>
                        <input
                          id="chk-zip"
                          type="text"
                          required
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="chk-country"
                          className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                        >
                          Country (ISO)
                        </label>
                        <input
                          id="chk-country"
                          type="text"
                          required
                          maxLength={2}
                          value={country}
                          onChange={(e) =>
                            setCountry(e.target.value.toUpperCase())
                          }
                          className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-sm uppercase focus:border-[var(--accent-primary)] focus:outline-none"
                        />
                      </div>
                    </div>

                    {error ? (
                      <p
                        role="alert"
                        className="rounded-md border border-[var(--status-danger)]/40 bg-red-500/10 px-3 py-2 text-xs text-[var(--status-danger)]"
                      >
                        {error}
                      </p>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={submitting || cart?.hasBlockingIssues}
                      className="w-full"
                    >
                      {submitting
                        ? 'Reserving Inventory...'
                        : 'Continue to Payment →'}
                    </Button>
                  </form>
                </Card>
              ) : checkoutSession ? (
                <Card className="p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                    <div>
                      <h2 className="text-lg font-semibold tracking-tight">
                        Payment &amp; Final Review
                      </h2>
                      <p className="mt-1 font-mono text-xs text-[var(--text-muted)]">
                        Stock reserved until{' '}
                        {new Date(
                          checkoutSession.expiresAt,
                        ).toLocaleTimeString()}
                      </p>
                    </div>
                    <Badge tone="success">STOCK RESERVED</Badge>
                  </div>

                  <form onSubmit={handleRecalculateQuote} className="flex gap-2">
                    <input
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Apply or change promo code (DESK10)"
                      className="h-9 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs uppercase placeholder:normal-case focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      disabled={submitting}
                    >
                      Recalculate
                    </Button>
                  </form>

                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                        {simulatedPayment
                          ? 'Stripe Test Mode Card Simulator'
                          : 'Stripe Payment Element'}
                      </span>
                      <Badge tone="neutral">PCI SAQ A</Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      Intent ID:{' '}
                      <span className="font-mono">
                        {checkoutSession.stripePaymentIntentId}
                      </span>
                      . Orders are created strictly via the idempotent{' '}
                      <code className="font-mono">/api/v1/webhooks/stripe</code>{' '}
                      pipeline upon payment confirmation.
                    </p>
                  </div>

                  {error ? (
                    <p
                      role="alert"
                      className="rounded-md border border-[var(--status-danger)]/40 bg-red-500/10 px-3 py-2 text-xs text-[var(--status-danger)]"
                    >
                      {error}
                    </p>
                  ) : null}

                  <Button
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    onClick={handleConfirmTestPayment}
                    className="w-full"
                  >
                    {submitting
                      ? 'Confirming Payment Webhook...'
                      : `Pay ${formatMoney(checkoutSession.totalCents, checkoutSession.currency as CurrencyCode)} (Test Mode)`}
                  </Button>
                </Card>
              ) : null}
            </div>

            <aside className="lg:col-span-5">
              <Card className="sticky top-24 p-6 space-y-4">
                <h2 className="text-lg font-semibold tracking-tight">
                  Order Summary
                </h2>

                {checkoutSession ? (
                  <>
                    <ul className="divide-y divide-[var(--border-hairline)] text-sm">
                      {checkoutSession.lineSnapshots.map((line) => (
                        <li
                          key={line.variantId}
                          className="flex justify-between gap-3 py-2.5"
                        >
                          <div>
                            <p className="font-medium">{line.titleSnapshot}</p>
                            <p className="font-mono text-[11px] text-[var(--text-muted)]">
                              Qty {line.quantity} · {line.skuSnapshot}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums">
                            {formatMoney(
                              line.unitPriceCents * line.quantity,
                              checkoutSession.currency as CurrencyCode,
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <dl className="space-y-2 border-t border-[var(--border-hairline)] pt-4 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">
                          Subtotal
                        </dt>
                        <dd className="font-mono tabular-nums">
                          {formatMoney(
                            checkoutSession.subtotalCents,
                            checkoutSession.currency as CurrencyCode,
                          )}
                        </dd>
                      </div>
                      {checkoutSession.discountCents > 0 ? (
                        <div className="flex justify-between text-[var(--status-success)]">
                          <dt>Discount ({checkoutSession.discountCode})</dt>
                          <dd className="font-mono tabular-nums">
                            -
                            {formatMoney(
                              checkoutSession.discountCents,
                              checkoutSession.currency as CurrencyCode,
                            )}
                          </dd>
                        </div>
                      ) : null}
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">
                          Shipping
                        </dt>
                        <dd className="font-mono tabular-nums">
                          {checkoutSession.shippingCents === 0
                            ? 'FREE'
                            : formatMoney(
                                checkoutSession.shippingCents,
                                checkoutSession.currency as CurrencyCode,
                              )}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">Tax</dt>
                        <dd className="font-mono tabular-nums">
                          {formatMoney(
                            checkoutSession.taxCents,
                            checkoutSession.currency as CurrencyCode,
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between border-t border-[var(--border-hairline)] pt-3 text-base font-semibold">
                        <dt>Total</dt>
                        <dd className="font-mono tabular-nums">
                          {formatMoney(
                            checkoutSession.totalCents,
                            checkoutSession.currency as CurrencyCode,
                          )}
                        </dd>
                      </div>
                    </dl>
                  </>
                ) : cart ? (
                  <>
                    <ul className="divide-y divide-[var(--border-hairline)] text-sm">
                      {cart.lines.map((line) => (
                        <li
                          key={line.id}
                          className="flex justify-between gap-3 py-2.5"
                        >
                          <div>
                            <p className="font-medium">{line.productTitle}</p>
                            <p className="font-mono text-[11px] text-[var(--text-muted)]">
                              {line.variantTitle} · Qty {line.quantity}
                            </p>
                          </div>
                          <span className="font-mono tabular-nums">
                            {formatMoney(line.lineTotalCents, currency)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <dl className="space-y-2 border-t border-[var(--border-hairline)] pt-4 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">
                          Subtotal
                        </dt>
                        <dd className="font-mono tabular-nums">
                          {formatMoney(cart.totals.subtotalCents, currency)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">
                          Shipping
                        </dt>
                        <dd className="font-mono tabular-nums">
                          {cart.totals.shippingCents === 0
                            ? 'FREE'
                            : formatMoney(cart.totals.shippingCents, currency)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[var(--text-secondary)]">
                          Est. Tax
                        </dt>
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
                  </>
                ) : null}
              </Card>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
