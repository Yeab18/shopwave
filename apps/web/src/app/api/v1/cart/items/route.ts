import { addCartItem, generateOpaqueToken } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor, setAnonCartCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const body = (await req.json()) as {
      variantId: string;
      quantity?: number;
    };
    const actor = await resolveCartActor();

    let newAnonToken: string | null = null;
    if (!actor.userId && !actor.anonymousToken) {
      newAnonToken = generateOpaqueToken();
      actor.anonymousToken = newAnonToken;
    }

    const cart = await addCartItem(actor, body);
    const res = NextResponse.json({ cart }, { status: 200 });
    if (newAnonToken) {
      setAnonCartCookie(res, newAnonToken);
    }
    return res;
  });
}
