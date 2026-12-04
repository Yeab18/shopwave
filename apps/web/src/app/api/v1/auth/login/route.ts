import { ANON_CART_COOKIE_NAME, loginUser } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import {
  clearAnonCartCookie,
  extractRequestMeta,
  setSessionCookie,
} from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const body = (await req.json()) as { email: string; password: string };
    const meta = extractRequestMeta(req);
    const anonymousToken = req.cookies.get(ANON_CART_COOKIE_NAME)?.value;

    const result = await loginUser(body, {
      ...meta,
      anonymousToken,
    });

    const res = NextResponse.json({ user: result.user }, { status: 200 });
    setSessionCookie(res, result.sessionToken);
    if (anonymousToken) clearAnonCartCookie(res);
    return res;
  });
}
