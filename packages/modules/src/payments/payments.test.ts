import { describe, expect, it } from 'vitest';
import { prisma, ProductStatus } from '@shopwave/db';
import { reserveStockForCheckoutTx } from '../inventory/index.js';
import { handleStripeEvent } from './service.js';

describe('stripe webhook idempotency & transactional commit', () => {
  const runDbIntegration = Boolean(process.env.RUN_DB_INTEGRATION_TESTS);

  it.skipIf(!runDbIntegration)(
    'creates order once, commits inventory, and ignores duplicate webhook replays',
    async () => {
      const suffix = Date.now().toString(36);
      const product = await prisma.product.create({
        data: {
          slug: `webhook-test-${suffix}`,
          title: 'Webhook Test Lamp',
          description: 'Integration test product',
          brand: 'LumenLab',
          status: ProductStatus.published,
          variants: {
            create: {
              sku: `WHK-${suffix}`,
              title: 'Slate',
              priceCents: 12000,
              inventoryItem: {
                create: { onHand: 5, reserved: 0, lowStockThreshold: 2 },
              },
            },
          },
        },
        include: { variants: true },
      });

      const variantId = product.variants[0]!.id;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      try {
        const checkout = await prisma.$transaction(async (tx) => {
          const created = await tx.checkoutSession.create({
            data: {
              email: `buyer-${suffix}@shopwave.dev`,
              subtotalCents: 24000,
              taxCents: 1920,
              shippingCents: 0,
              totalCents: 25920,
              shippingAddress: {
                fullName: 'Maya Lin',
                line1: '100 Studio Way',
                city: 'Seattle',
                postalCode: '98101',
                country: 'US',
              },
              lineSnapshots: [
                {
                  variantId,
                  titleSnapshot: 'Webhook Test Lamp — Slate',
                  skuSnapshot: `WHK-${suffix}`,
                  unitPriceCents: 12000,
                  quantity: 2,
                },
              ],
              stripePaymentIntentId: `pi_test_${suffix}`,
              idempotencyKey: `whk-idem-${suffix}`,
              expiresAt,
            },
          });

          await reserveStockForCheckoutTx(tx, {
            checkoutId: created.id,
            items: [{ variantId, quantity: 2 }],
            expiresAt,
          });
          return created;
        });

        const first = await handleStripeEvent({
          providerEventId: `evt_test_${suffix}`,
          type: 'payment_intent.succeeded',
          payload: { id: `evt_test_${suffix}` },
          checkoutId: checkout.id,
          paymentIntentId: `pi_test_${suffix}`,
          amountCents: 25920,
          currency: 'USD',
        });

        expect(first.deduplicated).toBe(false);
        expect(first.orderId).toBeTruthy();

        const replay = await handleStripeEvent({
          providerEventId: `evt_test_${suffix}`,
          type: 'payment_intent.succeeded',
          payload: { id: `evt_test_${suffix}` },
          checkoutId: checkout.id,
          paymentIntentId: `pi_test_${suffix}`,
          amountCents: 25920,
          currency: 'USD',
        });

        expect(replay.deduplicated).toBe(true);
        expect(replay.orderId).toBeNull();

        const inv = await prisma.inventoryItem.findUniqueOrThrow({
          where: { variantId },
        });
        expect(inv.onHand).toBe(3);
        expect(inv.reserved).toBe(0);

        const outboxCount = await prisma.outboxEvent.count({
          where: {
            type: 'order.paid',
            payload: { path: ['orderId'], equals: first.orderId! },
          },
        });
        expect(outboxCount).toBe(1);
      } finally {
        await prisma.order.deleteMany({
          where: { email: `buyer-${suffix}@shopwave.dev` },
        });
        await prisma.product.delete({ where: { id: product.id } });
      }
    },
  );
});
