import {
  ANON_CART_COOKIE_NAME,
  ANON_CART_COOKIE_TTL_DAYS,
  getSessionByToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_DAYS,
  type AuthSession,
  type CartActor,
} from '@shopwave/modules';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';

export function extractRequestMeta(req: NextRequest): {
  ipAddress: string;
  userAgent?: string;
} {
  const forwarded = req.headers.get('x-forwarded-for');
  const ipAddress =
    forwarded?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    '127.0.0.1';
  const userAgent = req.headers.get('user-agent') ?? undefined;
  return { ipAddress, userAgent };
}

export async function getCurrentSession(): Promise<AuthSession | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return getSessionByToken(token);
}

export async function resolveCartActor(): Promise<CartActor> {
  const store = await cookies();
  const sessionToken = store.get(SESSION_COOKIE_NAME)?.value;
  const session = await getSessionByToken(sessionToken);
  const anonymousToken = store.get(ANON_CART_COOKIE_NAME)?.value ?? null;
  return {
    userId: session?.user.id ?? null,
    anonymousToken,
  };
}

export function setSessionCookie(res: NextResponse, sessionToken: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function setAnonCartCookie(res: NextResponse, anonToken: string): void {
  res.cookies.set(ANON_CART_COOKIE_NAME, anonToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: ANON_CART_COOKIE_TTL_DAYS * 24 * 60 * 60,
  });
}

export function clearAnonCartCookie(res: NextResponse): void {
  res.cookies.set(ANON_CART_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}
