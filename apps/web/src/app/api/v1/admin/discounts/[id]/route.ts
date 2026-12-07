import { adminToggleDiscount } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async (requestId) => {
    const { id } = await context.params;
    const session = await getCurrentSession();
    const body = (await req.json()) as { isActive: boolean };
    const discount = await adminToggleDiscount(
      session,
      id,
      Boolean(body.isActive),
      requestId,
    );
    return NextResponse.json({ discount }, { status: 200 });
  });
}
