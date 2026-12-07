'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAll } = useShop();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as {
        error?: { message?: string };
        devVerificationToken?: string;
      };
      if (!res.ok) {
        setError(data.error?.message ?? 'Could not create account');
        return;
      }
      await refreshAll();
      if (data.devVerificationToken) {
        router.push(
          `/verify-email?token=${encodeURIComponent(data.devVerificationToken)}`,
        );
      } else {
        router.push('/account');
      }
    } catch {
      setError('Network error while creating account');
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
          <Badge tone="neutral">ARGON2ID SECURED</Badge>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Track orders, save wishlists, and sync your cart across devices.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
              >
                Password (min 8 chars)
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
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
              {submitting ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-[var(--text-secondary)]">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-medium text-[var(--accent-primary)] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </Card>
      </main>
    </div>
  );
}
