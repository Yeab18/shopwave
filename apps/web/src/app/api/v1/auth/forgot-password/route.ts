import { requestPasswordReset } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { extractRequestMeta } from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const body = (await req.json()) as { email: string };
    const meta = extractRequestMeta(req);
    const result = await requestPasswordReset(body, {
      ipAddress: meta.ipAddress,
    });
    return NextResponse.json(
      {
        ok: true,
        ...(result.resetToken ? { devResetToken: result.resetToken } : {}),
      },
      { status: 200 },
    );
  });
}
