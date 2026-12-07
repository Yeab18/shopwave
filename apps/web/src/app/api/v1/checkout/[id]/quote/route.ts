import { recalculateCheckoutQuote } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor } from '@/lib/session';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async () => {
    const { id } = await context.params;
    const actor = await resolveCartActor();
    const body = (await req.json()) as { discountCode?: string | null };
    const checkoutSession = await recalculateCheckoutQuote(id, actor, body);
    return NextResponse.json({ checkoutSession }, { status: 200 });
  });
}
