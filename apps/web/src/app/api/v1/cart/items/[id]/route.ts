import { removeCartItem, updateCartItemQuantity } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor } from '@/lib/session';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async () => {
    const { id } = await context.params;
    const body = (await req.json()) as { quantity: number };
    const actor = await resolveCartActor();
    const cart = await updateCartItemQuantity(actor, id, body);
    return NextResponse.json({ cart }, { status: 200 });
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return withApiHandler(req, async () => {
    const { id } = await context.params;
    const actor = await resolveCartActor();
    const cart = await removeCartItem(actor, id);
    return NextResponse.json({ cart }, { status: 200 });
  });
}
