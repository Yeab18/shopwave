import { getCheckoutSessionForActor } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async () => {
    const { id } = await context.params;
    const actor = await resolveCartActor();
    const checkoutSession = await getCheckoutSessionForActor(id, actor);
    return NextResponse.json({ checkoutSession }, { status: 200 });
  });
}
