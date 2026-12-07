import {
  adminCreateProduct,
  adminListProducts,
  type adminCreateProductSchema,
} from '@shopwave/modules';
import type { ProductStatus } from '@shopwave/db';
import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const session = await getCurrentSession();
    const status = req.nextUrl.searchParams.get('status') as ProductStatus | null;
    const products = await adminListProducts(
      session,
      status ? { status } : undefined,
    );
    return NextResponse.json({ products }, { status: 200 });
  });
}

export async function POST(req: NextRequest) {
  return withApiHandler(req, async (requestId) => {
    const session = await getCurrentSession();
    const body = (await req.json()) as z.input<typeof adminCreateProductSchema>;
    const product = await adminCreateProduct(session, body, requestId);
    return NextResponse.json({ product }, { status: 201 });
  });
}
