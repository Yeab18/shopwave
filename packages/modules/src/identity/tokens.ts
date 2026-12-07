import { createHash, randomBytes } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'shopwave_session';
export const ANON_CART_COOKIE_NAME = 'shopwave_anon_cart';
export const SESSION_TTL_DAYS = 30;
export const ANON_CART_COOKIE_TTL_DAYS = 90;
export const EMAIL_VERIFY_TTL_HOURS = 24;
export const PASSWORD_RESET_TTL_MINUTES = 30;

export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}
