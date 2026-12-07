import {
  adminAdjustStock,
  type adjustInventorySchema,
} from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ variantId: string }> },
) {
  return withApiHandler(req, async (requestId) => {
    const { variantId } = await context.params;
    const session = await getCurrentSession();
    const body = (await req.json()) as z.input<typeof adjustInventorySchema>;
    const inventoryItem = await adminAdjustStock(
      session,
      variantId,
      body,
      requestId,
    );
    return NextResponse.json({ inventoryItem }, { status: 200 });
  });
}
