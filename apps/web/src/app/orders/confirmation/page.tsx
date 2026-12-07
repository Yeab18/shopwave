'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { CheckoutSessionDto } from '@shopwave/modules';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Card } from '@shopwave/ui';
import { StorefrontHeader } from '@/components/storefront-header';

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const checkoutId = searchParams.get('checkoutId');
  const [session, setSession] = useState<CheckoutSessionDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!checkoutId) return;
    let active = true;

    async function fetchStatus() {
      try {
        const res = await fetch(`/api/v1/checkout/${checkoutId}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setError('Could not load confirmation details.');
          return;
        }
        const data = (await res.json()) as {
          checkoutSession: CheckoutSessionDto;
        };
        if (active) setSession(data.checkoutSession);
      } catch {
        if (active) setError('Network error loading confirmation.');
      }
    }

    void fetchStatus();
    return () => {
      active = false;
    };
  }, [checkoutId]);

  if (!checkoutId) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-xl font-semibold">No checkout reference provided</h1>
        <Link
          href="/products"
          className="mt-4 inline-block font-mono text-xs text-[var(--accent-primary)] hover:underline"
        >
          Return to catalog →
        </Link>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[var(--status-danger)]">{error}</p>
      </Card>
    );
  }

  if (!session) {
    return (
      <Card className="p-8 text-center">
        <p className="font-mono text-xs text-[var(--text-muted)]">
          Verifying payment confirmation...
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-5">
        <div>
          <Badge tone={session.status === 'completed' ? 'success' : 'warning'}>
            {session.status === 'completed'
              ? 'ORDER CONFIRMED'
              : `STATUS: ${session.status.toUpperCase()}`}
          </Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            Thank you for your order
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Confirmation email queued for{' '}
            <span className="font-mono">{session.email}</span>.
          </p>
        </div>

        <span className="font-mono text-lg font-semibold tabular-nums">
          {formatMoney(
            session.totalCents,
            (session.currency as CurrencyCode) ?? 'USD',
          )}
        </span>
      </div>

      <ul className="divide-y divide-[var(--border-hairline)] text-sm">
        {session.lineSnapshots.map((line) => (
          <li
            key={line.variantId}
            className="flex justify-between gap-3 py-3"
          >
            <div>
              <p className="font-medium">{line.titleSnapshot}</p>
              <p className="font-mono text-xs text-[var(--text-muted)]">
                SKU {line.skuSnapshot} · Qty {line.quantity}
              </p>
            </div>
            <span className="font-mono tabular-nums">
              {formatMoney(
                line.unitPriceCents * line.quantity,
                (session.currency as CurrencyCode) ?? 'USD',
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3 pt-2">
        {session.orderId ? (
          <Link
            href={`/orders/${session.orderId}`}
            className="inline-flex h-10 items-center rounded-md bg-[var(--accent-primary)] px-5 text-xs font-medium text-[var(--accent-foreground)]"
          >
            View Order &amp; Invoice →
          </Link>
        ) : null}
        <Link
          href="/orders"
          className="inline-flex h-10 items-center rounded-md border border-[var(--border-hairline)] px-5 text-xs font-medium"
        >
          Order History
        </Link>
        <Link
          href="/products"
          className="inline-flex h-10 items-center rounded-md border border-[var(--border-hairline)] px-5 text-xs font-medium"
        >
          Continue Shopping
        </Link>
      </div>
    </Card>
  );
}

export default function OrderConfirmationPage() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main id="main-content" className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <Suspense fallback={<Card className="p-8 text-sm">Loading...</Card>}>
          <ConfirmationContent />
        </Suspense>
      </main>
    </div>
  );
}
