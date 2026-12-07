'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

export default function LoginPage() {
  const router = useRouter();
  const { refreshAll } = useShop();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        setError(data.error?.message ?? 'Invalid email or password');
        return;
      }
      await refreshAll();
      router.push('/account');
    } catch {
      setError('Network error while signing in');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main
        id="main-content"
        className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-20"
      >
        <Card className="p-6 sm:p-8">
          <Badge tone="neutral">SECURE SESSION</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            Sign in to Shopwave
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Your guest cart merges automatically into your account on sign-in.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="font-mono text-[11px] text-[var(--accent-primary)] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-md border border-[var(--status-danger)]/30 bg-red-500/10 px-3 py-2 text-xs text-[var(--status-danger)]"
              >
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 border-t border-[var(--border-hairline)] pt-5 text-xs text-[var(--text-secondary)]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Seeded Demo Accounts
            </p>
            <p className="mt-1.5 font-mono">
              Customer: customer@shopwave.dev · Admin: admin@shopwave.dev
            </p>
            <p className="mt-0.5 font-mono text-[var(--text-muted)]">
              Password: ShopwaveDemo!2026
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            New to Shopwave?{' '}
            <Link
              href="/register"
              className="font-medium text-[var(--accent-primary)] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
}
