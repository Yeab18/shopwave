'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatMoney, type CurrencyCode } from '@shopwave/shared';
import { Badge, Button } from '@shopwave/ui';
import { useShop } from './shop-provider';
import { ThemeToggle } from './theme-toggle';

interface SuggestItem {
  id: string;
  slug: string;
  title: string;
  brand: string;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
}

export function StorefrontHeader({
  initialQuery = '',
}: {
  initialQuery?: string;
}) {
  const router = useRouter();
  const { user, cart, setDrawerOpen } = useShop();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<SuggestItem[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Gate 1 (High-Frequency): 0ms instant keyboard shortcut focus without animation lag
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/search/suggest?q=${encodeURIComponent(trimmed)}&limit=5`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: SuggestItem[] };
        setSuggestions(data.suggestions ?? []);
        setOpen(true);
      } catch {
        // Ignore aborted or network errors during typing
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    const trimmed = query.trim();
    router.push(
      trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : '/products',
    );
  }

  const isAdmin =
    user?.role === 'admin' || user?.role === 'super_admin';

  const searchDropdown =
    open && suggestions.length > 0 ? (
      <div
        role="listbox"
        aria-label="Search suggestions"
        style={{ boxShadow: 'var(--shadow-popover)' }}
        className="motion-surface absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
      >
        <ul className="divide-y divide-[var(--border-hairline)]">
          {suggestions.map((item) => (
            <li key={item.id}>
              <Link
                href={`/products/${item.slug}`}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-[var(--bg-subtle)]"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--text-primary)]">
                    {item.title}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]">
                    {item.brand}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[var(--text-primary)]">
                  {formatMoney(
                    item.priceCents,
                    (item.currency as CurrencyCode) ?? 'USD',
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-8">
        <div className="flex items-center gap-4 sm:gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-sm"
          >
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]"
            />
            <span className="font-mono text-sm font-semibold tracking-tight">
              SHOPWAVE
            </span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-5 text-sm text-[var(--text-secondary)] md:flex"
          >
            <Link
              href="/products"
              className="hover:text-[var(--text-primary)]"
            >
              All Gear
            </Link>
            <Link
              href="/products?category=mechanical-keyboards"
              className="hover:text-[var(--text-primary)]"
            >
              Keyboards
            </Link>
            <Link
              href="/products?category=desk-architecture"
              className="hover:text-[var(--text-primary)]"
            >
              Desk Setup
            </Link>
            <Link
              href="/products?category=desktop-audio"
              className="hover:text-[var(--text-primary)]"
            >
              Audio
            </Link>
          </nav>
        </div>

        <div className="relative hidden flex-1 max-w-md sm:block">
          <form onSubmit={handleSubmit} role="search">
            <label htmlFor="header-search" className="sr-only">
              Search hardware catalog
            </label>
            <input
              ref={inputRef}
              id="header-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (suggestions.length > 0) setOpen(true);
              }}
              placeholder="Search keyboards, walnut, DAC..."
              className="h-9 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 pr-14 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] md:inline-block">
              ⌘K
            </kbd>
          </form>
          {searchDropdown}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {isAdmin ? (
            <Link href="/admin" className="hidden sm:inline-flex">
              <Badge tone="accent">Admin</Badge>
            </Link>
          ) : null}
          {user ? (
            <Link href="/account" className="hidden sm:inline-flex">
              <Badge tone="neutral">{user.name ?? user.email}</Badge>
            </Link>
          ) : (
            <Link
              href="/login"
              className="hidden h-8 items-center rounded-md border border-[var(--border-hairline)] px-2.5 font-mono text-xs text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:inline-flex"
            >
              Sign in
            </Link>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setDrawerOpen(true)}
            aria-label={`Open shopping cart (${cart?.itemCount ?? 0} items)`}
            className="tabular-nums"
          >
            Cart ({cart?.itemCount ?? 0})
          </Button>
        </div>
      </div>

      <div className="border-t border-[var(--border-hairline)] px-4 py-2 sm:hidden">
        <div className="relative">
          <form onSubmit={handleSubmit} role="search">
            <label htmlFor="mobile-header-search" className="sr-only">
              Search hardware catalog
            </label>
            <input
              id="mobile-header-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                if (suggestions.length > 0) setOpen(true);
              }}
              placeholder="Search keyboards, walnut, DAC..."
              className="h-9 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </form>
          {searchDropdown}
        </div>
      </div>
    </header>
  );
}
