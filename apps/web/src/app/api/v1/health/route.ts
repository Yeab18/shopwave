import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@shopwave/db';
import { resolveRequestId } from '@/lib/request-id';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const requestId = resolveRequestId(req);
  let dbStatus: 'ok' | 'unconfigured' | 'error' = 'unconfigured';

  if (process.env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbStatus = 'ok';
    } catch {
      dbStatus = 'error';
    }
  }

  const healthy = dbStatus !== 'error';

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      service: 'shopwave-web',
      timestamp: new Date().toISOString(),
      requestId,
      checks: {
        database: dbStatus,
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'X-Request-Id': requestId,
        'Cache-Control': 'no-store',
      },
    },
  );
}
