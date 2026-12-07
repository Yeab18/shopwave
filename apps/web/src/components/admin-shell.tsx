'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Badge, Card } from '@shopwave/ui';
import { useShop } from './shop-provider';
import { StorefrontHeader } from './storefront-header';

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/inventory', label: 'Inventory' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/discounts', label: 'Promotions & Audit' },
] as const;

export function AdminShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useShop();

  const isAdmin =
    user?.role === 'admin' || user?.role === 'super_admin';

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <Card className="p-4">
              <div className="border-b border-[var(--border-hairline)] pb-3 mb-3">
                <Badge tone="accent">ADMIN OPERATE MODE</Badge>
                <p className="mt-2 font-mono text-xs text-[var(--text-muted)]">
                  {user ? user.email : 'Authentication Required'}
                </p>
              </div>
              <nav
                aria-label="Admin Navigation"
                className="flex flex-wrap gap-1.5 lg:flex-col"
              >
                {NAV_ITEMS.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-foreground)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </Card>
          </aside>

          <main id="main-content" className="space-y-6 lg:col-span-9">
            <div className="border-b border-[var(--border-hairline)] pb-4">
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {subtitle}
              </p>
            </div>

            {!isAdmin ? (
              <Card className="p-8 text-center">
                <Badge tone="warning">ADMIN ROLE REQUIRED</Badge>
                <h2 className="mt-3 text-xl font-semibold tracking-tight">
                  Sign in with an Admin account
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Demo super admin:{' '}
                  <code className="font-mono">admin@shopwave.dev</code> /{' '}
                  <code className="font-mono">ShopwaveDemo!2026</code>
                </p>
                <Link
                  href="/login"
                  className="mt-5 inline-flex h-10 items-center rounded-md bg-[var(--accent-primary)] px-5 text-xs font-medium text-[var(--accent-foreground)]"
                >
                  Go to Sign In
                </Link>
              </Card>
            ) : (
              children
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
