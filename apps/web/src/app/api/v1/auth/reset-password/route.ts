import { resetPasswordWithToken } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const body = (await req.json()) as { token: string; password: string };
    await resetPasswordWithToken(body);
    return NextResponse.json({ ok: true }, { status: 200 });
  });
}
