'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

export default function AccountPage() {
  const router = useRouter();
  const { user, cart, logout } = useShop();

  async function handleSignOut() {
    await logout();
    router.push('/');
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main
        id="main-content"
        className="mx-auto max-w-3xl px-4 py-12 sm:px-8 sm:py-16"
      >
        {!user ? (
          <Card className="p-8 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              Not signed in
            </h1>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Sign in to view your account details, order history, and wishlist.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-md bg-[var(--accent-primary)] px-5 text-xs font-medium text-[var(--accent-foreground)]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex h-10 items-center rounded-md border border-[var(--border-hairline)] px-5 text-xs font-medium"
              >
                Create Account
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="accent">{user.role.toUpperCase()}</Badge>
                  <Badge tone={user.emailVerifiedAt ? 'success' : 'warning'}>
                    {user.emailVerifiedAt ? 'EMAIL VERIFIED' : 'UNVERIFIED'}
                  </Badge>
                </div>
                <h1 className="mt-3 text-2xl font-semibold tracking-tight">
                  {user.name ?? 'Shopwave Account'}
                </h1>
                <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
                  {user.email}
                </p>
              </div>

              <Button variant="secondary" size="sm" onClick={handleSignOut}>
                Sign Out
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card className="p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Active Cart
                </p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                  {cart?.itemCount ?? 0} items
                </p>
                <Link
                  href="/cart"
                  className="mt-2 inline-block font-mono text-xs text-[var(--accent-primary)] hover:underline"
                >
                  Open cart →
                </Link>
              </Card>

              <Card className="p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Order History
                </p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Track confirmed orders, status timelines, and invoices.
                </p>
                <Link
                  href="/orders"
                  className="mt-2 inline-block font-mono text-xs text-[var(--accent-primary)] hover:underline"
                >
                  View orders →
                </Link>
              </Card>

              {user.role === 'admin' || user.role === 'super_admin' ? (
                <Card className="p-4 sm:col-span-2 border-[var(--accent-primary)]/30">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--accent-primary)]">
                    Operations Console
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    Manage products, stock adjustments, order fulfillment,
                    refunds, and audit logs.
                  </p>
                  <Link
                    href="/admin"
                    className="mt-2 inline-block font-mono text-xs font-medium text-[var(--accent-primary)] hover:underline"
                  >
                    Open Admin Console →
                  </Link>
                </Card>
              ) : null}
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
