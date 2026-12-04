import { logoutSession, SESSION_COOKIE_NAME } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { clearSessionCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    await logoutSession(token);
    const res = NextResponse.json({ ok: true }, { status: 200 });
    clearSessionCookie(res);
    return res;
  });
}
