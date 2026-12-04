import { getCatalogProductBySlug } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  return withApiHandler(req, async () => {
    const { slug } = await context.params;
    const product = await getCatalogProductBySlug(slug);
    return NextResponse.json({ product }, { status: 200 });
  });
}
