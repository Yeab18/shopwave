'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button, Card } from '@shopwave/ui';
import { StorefrontHeader } from '@/components/storefront-header';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        setError(data.error?.message ?? 'Invalid or expired reset token');
        return;
      }
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        Choose a new password
      </h1>

      {done ? (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-[var(--status-success)]">
            Password updated and existing sessions revoked.
          </p>
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-[var(--accent-primary)] text-xs font-medium text-[var(--accent-foreground)]"
          >
            Sign in with new password
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="reset-token"
              className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Reset Token
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reset-password"
              className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
            >
              New Password (min 8 chars)
            </label>
            <input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs text-[var(--status-danger)]">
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
            {submitting ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      )}
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-20">
        <Suspense fallback={<Card className="p-8 text-sm">Loading...</Card>}>
          <ResetPasswordForm />
        </Suspense>
      </main>
    </div>
  );
}
