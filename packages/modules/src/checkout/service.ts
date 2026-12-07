import { CheckoutSessionStatus, Prisma, prisma } from '@shopwave/db';
import { AppError, type CurrencyCode } from '@shopwave/shared';
import { getCart, type CartActor } from '../cart/index.js';
import {
  releaseReservationsForCheckoutTx,
  reserveStockForCheckoutTx,
} from '../inventory/index.js';
import { getOrderByCheckoutSession } from '../orders/index.js';
import {
  createPaymentIntentForCheckout,
  isRealStripeConfigured,
} from '../payments/index.js';
import { calculateCartQuote, type QuoteDiscountInput } from '../pricing/index.js';
import { validatePromoCode } from '../promotions/index.js';
import {
  quoteCheckoutSchema,
  RESERVATION_TTL_MINUTES,
  startCheckoutSchema,
  type CheckoutSessionDto,
  type ShippingAddressInput,
  type StartCheckoutInput,
} from './types.js';

function assertActorOwnsSession(
  session: { userId: string | null; anonymousToken: string | null },
  actor: CartActor,
): void {
  const userMatch = Boolean(actor.userId && session.userId === actor.userId);
  const anonMatch = Boolean(
    actor.anonymousToken && session.anonymousToken === actor.anonymousToken,
  );
  if (!userMatch && !anonMatch) {
    throw new AppError(
      'FORBIDDEN',
      'You do not have access to this checkout session',
      403,
    );
  }
}

function toDto(
  session: {
    id: string;
    status: CheckoutSessionStatus;
    email: string;
    currency: string;
    subtotalCents: number;
    discountCents: number;
    taxCents: number;
    shippingCents: number;
    totalCents: number;
    discountCode: string | null;
    shippingAddress: Prisma.JsonValue;
    lineSnapshots: Prisma.JsonValue;
    stripePaymentIntentId: string | null;
    expiresAt: Date;
  },
  orderId?: string | null,
): CheckoutSessionDto {
  return {
    id: session.id,
    status: session.status,
    email: session.email,
    currency: session.currency,
    subtotalCents: session.subtotalCents,
    discountCents: session.discountCents,
    taxCents: session.taxCents,
    shippingCents: session.shippingCents,
    totalCents: session.totalCents,
    discountCode: session.discountCode,
    shippingAddress: session.shippingAddress as unknown as ShippingAddressInput,
    lineSnapshots:
      session.lineSnapshots as unknown as CheckoutSessionDto['lineSnapshots'],
    stripePaymentIntentId: session.stripePaymentIntentId,
    expiresAt: session.expiresAt.toISOString(),
    ...(orderId !== undefined ? { orderId } : {}),
  };
}

export async function startCheckout(
  actor: CartActor,
  rawInput: StartCheckoutInput,
): Promise<{
  checkoutSession: CheckoutSessionDto;
  clientSecret: string;
  simulatedPayment: boolean;
}> {
  if (!actor.userId && !actor.anonymousToken) {
    throw new AppError('BAD_REQUEST', 'Active cart session is required', 400);
  }

  const parsed = startCheckoutSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid checkout details',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const input = parsed.data;

  // Idempotency: return existing session if caller retries with same Idempotency-Key
  const existing = await prisma.checkoutSession.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    assertActorOwnsSession(existing, actor);
    const simulated = !isRealStripeConfigured();
    return {
      checkoutSession: toDto(existing),
      clientSecret: simulated
        ? `pi_sim_secret_${existing.id.replace(/-/g, '')}`
        : (existing.stripePaymentIntentId ?? ''),
      simulatedPayment: simulated,
    };
  }

  const cart = await getCart(actor);
  if (cart.lines.length === 0) {
    throw new AppError('BAD_REQUEST', 'Your cart is empty', 400);
  }
  if (cart.hasBlockingIssues) {
    throw new AppError(
      'INSUFFICIENT_STOCK',
      'Resolve out-of-stock or reduced-quantity items before starting checkout',
      409,
    );
  }

  const lineSnapshots = cart.lines.map((line) => ({
    variantId: line.variantId,
    titleSnapshot: `${line.productTitle} — ${line.variantTitle}`,
    skuSnapshot: line.sku,
    unitPriceCents: line.currentUnitPriceCents,
    quantity: line.quantity,
  }));

  const rawSubtotal = lineSnapshots.reduce(
    (sum, l) => sum + l.unitPriceCents * l.quantity,
    0,
  );

  const effectivePromoCode = input.discountCode ?? cart.discountCode;
  let quoteDiscount: QuoteDiscountInput | null = null;
  let appliedCode: string | null = null;

  if (effectivePromoCode) {
    const promo = await validatePromoCode(effectivePromoCode, rawSubtotal);
    quoteDiscount = promo.quoteInput;
    appliedCode = promo.code;
  }

  const quote = calculateCartQuote({
    lines: lineSnapshots.map((l) => ({
      unitPriceCents: l.unitPriceCents,
      quantity: l.quantity,
    })),
    currency: (cart.currency as CurrencyCode) ?? 'USD',
    discount: quoteDiscount,
  });

  const expiresAt = new Date(
    Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000,
  );

  const session = await prisma.$transaction(async (tx) => {
    const created = await tx.checkoutSession.create({
      data: {
        userId: actor.userId ?? null,
        anonymousToken: actor.anonymousToken ?? null,
        email: input.email.toLowerCase(),
        status: CheckoutSessionStatus.open,
        currency: quote.currency,
        subtotalCents: quote.subtotalCents,
        discountCents: quote.discountCents,
        taxCents: quote.taxCents,
        shippingCents: quote.shippingCents,
        totalCents: quote.totalCents,
        discountCode: appliedCode,
        shippingAddress: input.shippingAddress as unknown as Prisma.InputJsonValue,
        lineSnapshots: lineSnapshots as unknown as Prisma.InputJsonValue,
        idempotencyKey: input.idempotencyKey,
        expiresAt,
      },
    });

    await reserveStockForCheckoutTx(tx, {
      checkoutId: created.id,
      items: lineSnapshots.map((l) => ({
        variantId: l.variantId,
        quantity: l.quantity,
      })),
      expiresAt,
    });

    return created;
  });

  let intent;
  try {
    intent = await createPaymentIntentForCheckout({
      checkoutId: session.id,
      amountCents: session.totalCents,
      currency: session.currency,
      email: session.email,
      idempotencyKey: input.idempotencyKey,
    });
  } catch (err) {
    await prisma.$transaction(async (tx) => {
      await tx.checkoutSession.updateMany({
        where: { id: session.id, status: CheckoutSessionStatus.open },
        data: { status: CheckoutSessionStatus.cancelled },
      });
      await releaseReservationsForCheckoutTx(tx, session.id);
    });
    throw err;
  }

  const updated = await prisma.checkoutSession.update({
    where: { id: session.id },
    data: { stripePaymentIntentId: intent.intentId },
  });

  return {
    checkoutSession: toDto(updated),
    clientSecret: intent.clientSecret,
    simulatedPayment: intent.simulated,
  };
}

export async function recalculateCheckoutQuote(
  checkoutId: string,
  actor: CartActor,
  rawBody: { discountCode?: string | null },
): Promise<CheckoutSessionDto> {
  const parsed = quoteCheckoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new AppError('BAD_REQUEST', 'Invalid quote parameters', 400);
  }

  const session = await prisma.checkoutSession.findUnique({
    where: { id: checkoutId },
  });
  if (!session) {
    throw new AppError('NOT_FOUND', 'Checkout session not found', 404);
  }
  assertActorOwnsSession(session, actor);

  if (session.status !== CheckoutSessionStatus.open) {
    throw new AppError('CONFLICT', 'Checkout session is no longer open', 409);
  }

  const lines =
    session.lineSnapshots as unknown as CheckoutSessionDto['lineSnapshots'];
  const rawSubtotal = lines.reduce(
    (sum, l) => sum + l.unitPriceCents * l.quantity,
    0,
  );

  let quoteDiscount: QuoteDiscountInput | null = null;
  let nextCode: string | null = null;

  if (parsed.data.discountCode) {
    const promo = await validatePromoCode(parsed.data.discountCode, rawSubtotal);
    quoteDiscount = promo.quoteInput;
    nextCode = promo.code;
  }

  const quote = calculateCartQuote({
    lines: lines.map((l) => ({
      unitPriceCents: l.unitPriceCents,
      quantity: l.quantity,
    })),
    currency: (session.currency as CurrencyCode) ?? 'USD',
    discount: quoteDiscount,
  });

  const updated = await prisma.checkoutSession.update({
    where: { id: session.id },
    data: {
      discountCode: nextCode,
      subtotalCents: quote.subtotalCents,
      discountCents: quote.discountCents,
      taxCents: quote.taxCents,
      shippingCents: quote.shippingCents,
      totalCents: quote.totalCents,
    },
  });

  return toDto(updated);
}

export async function getCheckoutSessionForActor(
  checkoutId: string,
  actor: CartActor,
): Promise<CheckoutSessionDto> {
  const session = await prisma.checkoutSession.findUnique({
    where: { id: checkoutId },
  });
  if (!session) {
    throw new AppError('NOT_FOUND', 'Checkout session not found', 404);
  }
  assertActorOwnsSession(session, actor);

  const order =
    session.status === CheckoutSessionStatus.completed
      ? await getOrderByCheckoutSession(session.id)
      : null;

  return toDto(session, order?.id ?? null);
}
