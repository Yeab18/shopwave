import { describe, expect, it, beforeEach } from 'vitest';
import { AppError } from '@shopwave/shared';
import { requireAuth, requireOwnership, requireRole } from './authz.js';
import { hashPassword, verifyPassword } from './password.js';
import {
  assertRateLimit,
  clearMemoryRateLimitsForTest,
} from './rate-limit.js';
import { generateOpaqueToken, hashToken } from './tokens.js';
import type { AuthSession } from './types.js';

describe('identity password hashing', () => {
  it('hashes with argon2id and verifies matching & non-matching passwords', async () => {
    const hash = await hashPassword('CorrectHorseBattery99!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword('CorrectHorseBattery99!', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword!', hash)).toBe(false);
  });
});

describe('identity opaque tokens', () => {
  it('generates distinct tokens and deterministic SHA-256 digests', () => {
    const a = generateOpaqueToken();
    const b = generateOpaqueToken();
    expect(a).not.toBe(b);
    expect(hashToken(a)).toHaveLength(64);
    expect(hashToken(a)).toBe(hashToken(a));
  });
});

describe('identity RBAC and ownership guards', () => {
  const customerSession: AuthSession = {
    sessionId: 'sess-1',
    expiresAt: new Date(Date.now() + 60_000),
    user: {
      id: 'user-1',
      email: 'buyer@shopwave.dev',
      name: 'Buyer',
      role: 'customer',
      emailVerifiedAt: new Date(),
    },
  };

  const adminSession: AuthSession = {
    ...customerSession,
    user: { ...customerSession.user, id: 'admin-1', role: 'admin' },
  };

  it('rejects unauthenticated callers and disallowed roles', () => {
    expect(() => requireAuth(null)).toThrow(AppError);
    expect(() => requireRole(customerSession, ['admin', 'super_admin'])).toThrow(
      AppError,
    );
    expect(requireRole(adminSession, ['admin'])).toEqual(adminSession);
  });

  it('enforces resource ownership with admin override', () => {
    expect(requireOwnership(customerSession, 'user-1')).toEqual(customerSession);
    expect(() => requireOwnership(customerSession, 'user-2')).toThrow(AppError);
    expect(requireOwnership(adminSession, 'user-2')).toEqual(adminSession);
  });
});

describe('identity rate limiting', () => {
  beforeEach(() => {
    clearMemoryRateLimitsForTest();
  });

  it('blocks requests exceeding the configured threshold', async () => {
    await assertRateLimit({ key: 'test:ip', limit: 2, windowSeconds: 60 });
    await assertRateLimit({ key: 'test:ip', limit: 2, windowSeconds: 60 });
    await expect(
      assertRateLimit({ key: 'test:ip', limit: 2, windowSeconds: 60 }),
    ).rejects.toThrow(AppError);
  });
});
