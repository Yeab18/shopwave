import { getOrderDetail } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async () => {
    const { id } = await context.params;
    const session = await getCurrentSession();
    const order = await getOrderDetail(id, session);
    return NextResponse.json({ order }, { status: 200 });
  });
}
