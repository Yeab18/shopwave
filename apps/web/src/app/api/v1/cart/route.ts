import { getCart } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withApiHandler(req, async () => {
    const actor = await resolveCartActor();
    const cart = await getCart(actor);
    return NextResponse.json({ cart }, { status: 200 });
  });
}
