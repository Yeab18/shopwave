import {
  applyCartDiscount,
  clearCartDiscount,
  generateOpaqueToken,
} from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';
import { resolveCartActor, setAnonCartCookie } from '@/lib/session';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const body = (await req.json()) as { code: string };
    const actor = await resolveCartActor();

    let newAnonToken: string | null = null;
    if (!actor.userId && !actor.anonymousToken) {
      newAnonToken = generateOpaqueToken();
      actor.anonymousToken = newAnonToken;
    }

    const cart = await applyCartDiscount(actor, body);
    const res = NextResponse.json({ cart }, { status: 200 });
    if (newAnonToken) {
      setAnonCartCookie(res, newAnonToken);
    }
    return res;
  });
}

export async function DELETE(req: NextRequest) {
  return withApiHandler(req, async () => {
    const actor = await resolveCartActor();
    const cart = await clearCartDiscount(actor);
    return NextResponse.json({ cart }, { status: 200 });
  });
}
