import {
  CheckoutSessionStatus,
  PaymentStatus,
  Prisma,
  prisma,
} from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import {
  commitReservationsForOrderTx,
  releaseReservationsForCheckoutTx,
} from '../inventory/index.js';
import { createOrderFromCheckoutTx } from '../orders/index.js';
import { redeemDiscountTx } from '../promotions/index.js';
import { getStripeClient, isRealStripeConfigured } from './stripe-client.js';

export interface CreatedIntentResult {
  intentId: string;
  clientSecret: string;
  simulated: boolean;
}

export async function createPaymentIntentForCheckout(params: {
  checkoutId: string;
  amountCents: number;
  currency: string;
  email: string;
  idempotencyKey: string;
}): Promise<CreatedIntentResult> {
  const stripe = getStripeClient();
  if (!stripe) {
    return {
      intentId: `pi_sim_${params.checkoutId.replace(/-/g, '')}`,
      clientSecret: `pi_sim_secret_${params.checkoutId.replace(/-/g, '')}`,
      simulated: true,
    };
  }

  const intent = await stripe.paymentIntents.create(
    {
      amount: params.amountCents,
      currency: params.currency.toLowerCase(),
      receipt_email: params.email,
      metadata: {
        checkout_id: params.checkoutId,
      },
      automatic_payment_methods: { enabled: true },
    },
    { idempotencyKey: `checkout_${params.idempotencyKey}` },
  );

  if (!intent.client_secret) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Stripe did not return a PaymentIntent client_secret',
      502,
    );
  }

  return {
    intentId: intent.id,
    clientSecret: intent.client_secret,
    simulated: false,
  };
}

export async function handleStripeEvent(params: {
  providerEventId: string;
  type: string;
  payload: unknown;
  checkoutId?: string;
  paymentIntentId?: string;
  amountCents?: number;
  currency?: string;
}): Promise<{ deduplicated: boolean; orderId: string | null }> {
  try {
    await prisma.webhookEvent.create({
      data: {
        provider: 'stripe',
        providerEventId: params.providerEventId,
        type: params.type,
        payload: params.payload as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return { deduplicated: true, orderId: null };
    }
    throw err;
  }

  if (params.type === 'payment_intent.succeeded') {
    if (!params.checkoutId) {
      await prisma.webhookEvent.update({
        where: {
          provider_providerEventId: {
            provider: 'stripe',
            providerEventId: params.providerEventId,
          },
        },
        data: { processedAt: new Date() },
      });
      return { deduplicated: false, orderId: null };
    }

    const orderId = await prisma.$transaction(async (tx) => {
      const session = await tx.checkoutSession.findUnique({
        where: { id: params.checkoutId },
      });

      if (!session) {
        throw new AppError('NOT_FOUND', 'Checkout session not found', 404);
      }

      if (session.status === CheckoutSessionStatus.completed) {
        const existingOrder = await tx.order.findUnique({
          where: { checkoutSessionId: session.id },
          select: { id: true },
        });
        await tx.webhookEvent.update({
          where: {
            provider_providerEventId: {
              provider: 'stripe',
              providerEventId: params.providerEventId,
            },
          },
          data: { processedAt: new Date() },
        });
        return existingOrder?.id ?? null;
      }

      const order = await createOrderFromCheckoutTx(tx, session);
      await commitReservationsForOrderTx(tx, session.id, order.id);

      if (session.discountCode && session.discountCents > 0) {
        await redeemDiscountTx(tx, {
          code: session.discountCode,
          orderId: order.id,
          amountCents: session.discountCents,
        });
      }

      const intentId =
        params.paymentIntentId ??
        session.stripePaymentIntentId ??
        `pi_${session.id}`;

      await tx.payment.upsert({
        where: { providerIntentId: intentId },
        update: {
          status: PaymentStatus.succeeded,
          rawEventRef: params.providerEventId,
        },
        create: {
          orderId: order.id,
          provider: 'stripe',
          providerIntentId: intentId,
          amountCents: params.amountCents ?? session.totalCents,
          currency: (params.currency ?? session.currency).toUpperCase(),
          status: PaymentStatus.succeeded,
          rawEventRef: params.providerEventId,
        },
      });

      await tx.checkoutSession.update({
        where: { id: session.id },
        data: { status: CheckoutSessionStatus.completed },
      });

      await tx.outboxEvent.create({
        data: {
          type: 'order.paid',
          payload: {
            orderId: order.id,
            orderNumber: order.number,
            email: order.email,
            totalCents: order.totalCents,
            currency: order.currency,
          },
        },
      });

      await tx.webhookEvent.update({
        where: {
          provider_providerEventId: {
            provider: 'stripe',
            providerEventId: params.providerEventId,
          },
        },
        data: { processedAt: new Date() },
      });

      return order.id;
    });

    return { deduplicated: false, orderId };
  }

  if (
    params.type === 'payment_intent.payment_failed' ||
    params.type === 'payment_intent.canceled'
  ) {
    if (params.checkoutId) {
      await prisma.$transaction(async (tx) => {
        const updated = await tx.checkoutSession.updateMany({
          where: {
            id: params.checkoutId,
            status: CheckoutSessionStatus.open,
          },
          data: { status: CheckoutSessionStatus.cancelled },
        });
        if (updated.count === 1) {
          await releaseReservationsForCheckoutTx(tx, params.checkoutId!);
          await tx.outboxEvent.create({
            data: {
              type: 'checkout.payment_failed',
              payload: { checkoutId: params.checkoutId },
            },
          });
        }
        await tx.webhookEvent.update({
          where: {
            provider_providerEventId: {
              provider: 'stripe',
              providerEventId: params.providerEventId,
            },
          },
          data: { processedAt: new Date() },
        });
      });
    }
    return { deduplicated: false, orderId: null };
  }

  await prisma.webhookEvent.update({
    where: {
      provider_providerEventId: {
        provider: 'stripe',
        providerEventId: params.providerEventId,
      },
    },
    data: { processedAt: new Date() },
  });

  return { deduplicated: false, orderId: null };
}

export async function verifyAndHandleStripeWebhook(params: {
  rawBody: string;
  signature: string | null;
}) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !webhookSecret || webhookSecret.includes('replace_me')) {
    throw new AppError(
      'BAD_REQUEST',
      'Stripe webhook secret is not configured',
      400,
    );
  }
  if (!params.signature) {
    throw new AppError('BAD_REQUEST', 'Missing Stripe-Signature header', 400);
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      params.rawBody,
      params.signature,
      webhookSecret,
    );
  } catch {
    throw new AppError('BAD_REQUEST', 'Invalid Stripe webhook signature', 400);
  }

  const obj = event.data.object as {
    id?: string;
    amount?: number;
    currency?: string;
    metadata?: Record<string, string>;
  };

  return handleStripeEvent({
    providerEventId: event.id,
    type: event.type,
    payload: event,
    checkoutId: obj.metadata?.checkout_id,
    paymentIntentId: obj.id,
    amountCents: obj.amount,
    currency: obj.currency,
  });
}

export async function confirmTestModeCheckout(params: {
  checkoutId: string;
  userId?: string | null;
  anonymousToken?: string | null;
}) {
  if (isRealStripeConfigured()) {
    throw new AppError(
      'FORBIDDEN',
      'Test confirmation endpoint is disabled when live Stripe keys are configured',
      403,
    );
  }

  const session = await prisma.checkoutSession.findUnique({
    where: { id: params.checkoutId },
  });
  if (!session) {
    throw new AppError('NOT_FOUND', 'Checkout session not found', 404);
  }

  const ownsByUser = Boolean(params.userId && session.userId === params.userId);
  const ownsByAnon = Boolean(
    params.anonymousToken && session.anonymousToken === params.anonymousToken,
  );
  if (!ownsByUser && !ownsByAnon) {
    throw new AppError('FORBIDDEN', 'You do not own this checkout session', 403);
  }

  return handleStripeEvent({
    providerEventId: `evt_sim_${session.id}`,
    type: 'payment_intent.succeeded',
    payload: {
      id: `evt_sim_${session.id}`,
      type: 'payment_intent.succeeded',
      checkoutId: session.id,
    },
    checkoutId: session.id,
    paymentIntentId: session.stripePaymentIntentId ?? `pi_sim_${session.id}`,
    amountCents: session.totalCents,
    currency: session.currency,
  });
}
