import {
  adminCreateDiscount,
  adminListDiscounts,
  type adminCreateDiscountSchema,
} from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const session = await getCurrentSession();
    const discounts = await adminListDiscounts(session);
    return NextResponse.json({ discounts }, { status: 200 });
  });
}

export async function POST(req: NextRequest) {
  return withApiHandler(req, async (requestId) => {
    const session = await getCurrentSession();
    const body = (await req.json()) as z.input<typeof adminCreateDiscountSchema>;
    const discount = await adminCreateDiscount(session, body, requestId);
    return NextResponse.json({ discount }, { status: 201 });
  });
}
