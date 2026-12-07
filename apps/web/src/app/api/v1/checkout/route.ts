import { startCheckout, type StartCheckoutInput } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor } from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const actor = await resolveCartActor();
    const body = (await req.json()) as Partial<StartCheckoutInput>;
    const headerKey = req.headers.get('idempotency-key') ?? undefined;

    const result = await startCheckout(actor, {
      ...(body as StartCheckoutInput),
      idempotencyKey: headerKey ?? body.idempotencyKey ?? '',
    });

    return NextResponse.json(result, { status: 201 });
  });
}
