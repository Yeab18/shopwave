import { getCategoryTree } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const categories = await getCategoryTree();
    return NextResponse.json({ categories }, { status: 200 });
  });
}
