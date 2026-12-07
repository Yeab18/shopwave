import { listUserOrders } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const session = await getCurrentSession();
    const limitParam = req.nextUrl.searchParams.get('limit');
    const cursor = req.nextUrl.searchParams.get('cursor') ?? undefined;
    const page = await listUserOrders(session, {
      limit: limitParam ? Number(limitParam) : undefined,
      cursor,
    });
    return NextResponse.json(page, { status: 200 });
  });
}
