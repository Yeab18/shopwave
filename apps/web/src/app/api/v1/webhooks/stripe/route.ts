import { verifyAndHandleStripeWebhook } from '@shopwave/modules';
import { NextRequest, NextResponse } from 'next/server';
import { withApiHandler } from '@/lib/api-handler';

export async function POST(req: NextRequest) {
  return withApiHandler(req, async () => {
    const rawBody = await req.text();
    const signature = req.headers.get('stripe-signature');
    const result = await verifyAndHandleStripeWebhook({ rawBody, signature });
    return NextResponse.json({ received: true, ...result }, { status: 200 });
  });
}
