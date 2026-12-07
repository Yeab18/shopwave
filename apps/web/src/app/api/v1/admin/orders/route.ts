import { adminListOrders } from '@shopwave/modules';
import type { OrderStatus } from '@shopwave/db';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const session = await getCurrentSession();
    const status = req.nextUrl.searchParams.get('status') as OrderStatus | null;
    const cursor = req.nextUrl.searchParams.get('cursor') ?? undefined;
    const limitParam = req.nextUrl.searchParams.get('limit');

    const page = await adminListOrders(session, {
      status: status ?? undefined,
      cursor,
      limit: limitParam ? Number(limitParam) : undefined,
    });
    return NextResponse.json(page, { status: 200 });
  });
}
