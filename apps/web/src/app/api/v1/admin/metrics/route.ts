import { getAdminDashboardMetrics } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { getCurrentSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const session = await getCurrentSession();
    const metrics = await getAdminDashboardMetrics(session);
    return NextResponse.json({ metrics }, { status: 200 });
  });
}
