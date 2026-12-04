import { verifyEmailToken } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const body = (await req.json()) as { token: string };
    await verifyEmailToken(body);
    return NextResponse.json({ verified: true }, { status: 200 });
  });
}
