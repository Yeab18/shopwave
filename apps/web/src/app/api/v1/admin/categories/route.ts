import {
  adminCreateCategory,
  type adminCreateCategorySchema,
} from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async (requestId) => {
    const session = await getCurrentSession();
    const body = (await req.json()) as z.input<typeof adminCreateCategorySchema>;
    const category = await adminCreateCategory(session, body, requestId);
    return NextResponse.json({ category }, { status: 201 });
  });
}
