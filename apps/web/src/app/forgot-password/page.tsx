'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, Card } from '@shopwave/ui';
import { StorefrontHeader } from '@/components/storefront-header';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { devResetToken?: string };
      setSent(true);
      setDevToken(data.devResetToken ?? null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <StorefrontHeader />
      <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-20">
        <Card className="p-6 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">
            Reset password
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Enter your email and we will issue a time-limited reset token.
          </p>

          {sent ? (
            <div className="mt-6 space-y-4">
              <p className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-sm">
                If an account exists for that email, a reset link has been
                queued.
              </p>
              {devToken ? (
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="inline-flex h-10 w-full items-center justify-center rounded-md bg-[var(--accent-primary)] text-xs font-medium text-[var(--accent-foreground)]"
                >
                  Continue to Reset Password (Dev Token) →
                </Link>
              ) : null}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]"
                >
                  Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? 'Submitting...' : 'Send Reset Link'}
              </Button>
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
