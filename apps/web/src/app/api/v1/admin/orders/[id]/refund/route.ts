import {
  adminRefundOrder,
  type adminRefundOrderSchema,
} from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async (requestId) => {
    const { id } = await context.params;
    const session = await getCurrentSession();
    const body = (await req.json()) as z.input<typeof adminRefundOrderSchema>;
    const result = await adminRefundOrder(session, id, body, requestId);
    return NextResponse.json(result, { status: 200 });
  });
}
