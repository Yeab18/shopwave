import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { argon2idAsync } from '@noble/hashes/argon2.js';

const ARGON_PARAMS = {
  t: 2,
  m: 19456,
  p: 1,
  dkLen: 32,
} as const;

/**
 * Hashes a plaintext password using Argon2id.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await argon2idAsync(
    Buffer.from(password, 'utf8'),
    salt,
    ARGON_PARAMS,
  );
  return `$argon2id$m=${ARGON_PARAMS.m},t=${ARGON_PARAMS.t},p=${ARGON_PARAMS.p}$${salt.toString('base64url')}$${Buffer.from(derived).toString('base64url')}`;
}

/**
 * Verifies a plaintext password in constant time against Argon2id (or legacy dev scrypt) hashes.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (storedHash.startsWith('$argon2id$')) {
    const parts = storedHash.split('$');
    // ['', 'argon2id', 'm=...,t=...,p=...', '<salt>', '<hash>']
    if (parts.length !== 5) return false;
    const paramPart = parts[2] ?? '';
    const saltB64 = parts[3] ?? '';
    const hashB64 = parts[4] ?? '';

    const match = /^m=(\d+),t=(\d+),p=(\d+)$/.exec(paramPart);
    if (!match) return false;

    const m = Number(match[1]);
    const t = Number(match[2]);
    const p = Number(match[3]);
    const salt = Buffer.from(saltB64, 'base64url');
    const expected = Buffer.from(hashB64, 'base64url');
    if (expected.length === 0) return false;

    const derived = await argon2idAsync(Buffer.from(password, 'utf8'), salt, {
      m,
      t,
      p,
      dkLen: expected.length,
    });
    const actual = Buffer.from(derived);
    return (
      actual.length === expected.length && timingSafeEqual(actual, expected)
    );
  }

  if (storedHash.startsWith('scrypt:')) {
    const [, salt, hex] = storedHash.split(':');
    if (!salt || !hex) return false;
    const expected = Buffer.from(hex, 'hex');
    const actual = scryptSync(password, salt, expected.length);
    return (
      actual.length === expected.length && timingSafeEqual(actual, expected)
    );
  }

  return false;
}
