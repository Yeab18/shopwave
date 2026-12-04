'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button, Card } from '@shopwave/ui';
import { useShop } from '@/components/shop-provider';
import { StorefrontHeader } from '@/components/storefront-header';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { refreshAll } = useShop();
  const initialToken = searchParams.get('token') ?? '';
  const [token, setToken] = useState(initialToken);
  const [status, setStatus] = useState<'idle' | 'verifying' | 'verified' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  const submitToken = useCallback(
    async (targetToken: string) => {
      setStatus('verifying');
      setMessage(null);
      try {
        const res = await fetch('/api/v1/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: targetToken }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: { message?: string } };
          setStatus('error');
          setMessage(data.error?.message ?? 'Invalid or expired token');
          return;
        }
        setStatus('verified');
        await refreshAll();
      } catch {
        setStatus('error');
        setMessage('Network error while verifying email');
      }
    },
    [refreshAll],
  );

  useEffect(() => {
    if (initialToken) {
      void submitToken(initialToken);
    }
  }, [initialToken, submitToken]);

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Verify email</h1>

      {status === 'verified' ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-[var(--status-success)]">
            Your email address has been verified.
          </p>
          <Link
            href="/account"
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-[var(--accent-primary)] text-xs font-medium text-[var(--accent-foreground)]"
          >
            Go to Account
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitToken(token);
          }}
          className="mt-5 space-y-4"
        >
          <div>
            <label
              htmlFor="verify-token"
              className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
            >
              Verification Token
            </label>
            <input
              id="verify-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 font-mono text-xs focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          {message ? (
            <p role="alert" className="text-xs text-[var(--status-danger)]">
              {message}
            </p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={status === 'verifying'}
            className="w-full"
          >
            {status === 'verifying' ? 'Verifying...' : 'Verify Email'}
          </Button>
        </form>
      )}
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-20">
        <Suspense fallback={<Card className="p-8 text-sm">Loading...</Card>}>
          <VerifyEmailContent />
        </Suspense>
      </main>
    </div>
  );
}
