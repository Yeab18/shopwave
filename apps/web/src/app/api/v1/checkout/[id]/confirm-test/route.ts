import { confirmTestModeCheckout } from '@shopwave/modules';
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
    const result = await confirmTestModeCheckout({
      checkoutId: id,
      userId: actor.userId,
      anonymousToken: actor.anonymousToken,
    });
    return NextResponse.json(result, { status: 200 });
  });
}
