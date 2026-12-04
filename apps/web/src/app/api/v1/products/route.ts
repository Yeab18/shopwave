import { listCatalogProducts } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { searchParamsToRecord, withApiHandler } from '@/lib/api-handler';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const params = searchParamsToRecord(req.nextUrl.searchParams);
    const result = await listCatalogProducts(params);
    return NextResponse.json(result, { status: 200 });
  });
}
