import { describe, expect, it } from 'vitest';
import { prisma, ProductStatus } from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import { availableStock, reserveStockForCheckoutTx } from './index.js';

/**
 * Unit + conditional PostgreSQL integration test for Section 10.2:
 * Fires 50 parallel checkouts at 10 units of stock and asserts exactly 10 succeed.
 */
describe('inventory reservation concurrency', () => {
  it('allows exactly 10 reservations out of 50 parallel requests in simulated atomic lock', async () => {
    const onHand = 10;
    let reserved = 0;

    async function atomicReserve(qty: number): Promise<boolean> {
      // Simulates PostgreSQL row-level UPDATE ... WHERE (on_hand - reserved) >= qty
      await Promise.resolve();
      if (availableStock(onHand, reserved) < qty) {
        return false;
      }
      reserved += qty;
      return true;
    }

    const results = await Promise.all(
      Array.from({ length: 50 }, () => atomicReserve(1)),
    );

    const succeeded = results.filter(Boolean).length;
    const failed = results.filter((ok) => !ok).length;

    expect(succeeded).toBe(10);
    expect(failed).toBe(40);
    expect(reserved).toBe(10);
    expect(onHand - reserved).toBe(0);
  });

  const runDbIntegration = Boolean(process.env.RUN_DB_INTEGRATION_TESTS);

  it.skipIf(!runDbIntegration)(
    'prevents overselling across 50 parallel PostgreSQL transactions on 10 units of stock',
    async () => {
      const suffix = Date.now().toString(36);
      const product = await prisma.product.create({
        data: {
          slug: `race-test-kb-${suffix}`,
          title: 'Concurrency Test Keyboard',
          description: 'Integration test product',
          brand: 'Kuro Hardware',
          status: ProductStatus.published,
          variants: {
            create: {
              sku: `RACE-${suffix}`,
              title: 'Test Variant',
              priceCents: 10000,
              inventoryItem: {
                create: {
                  onHand: 10,
                  reserved: 0,
                  lowStockThreshold: 2,
                },
              },
            },
          },
        },
        include: { variants: true },
      });

      const variantId = product.variants[0]!.id;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      try {
        const outcomes = await Promise.allSettled(
          Array.from({ length: 50 }, async (_, idx) => {
            return prisma.$transaction(async (tx) => {
              const checkout = await tx.checkoutSession.create({
                data: {
                  email: `race${idx}@shopwave.dev`,
                  subtotalCents: 10000,
                  totalCents: 10000,
                  shippingAddress: { fullName: 'Race Tester' },
                  lineSnapshots: [
                    {
                      variantId,
                      titleSnapshot: 'Race KB',
                      skuSnapshot: `RACE-${suffix}`,
                      unitPriceCents: 10000,
                      quantity: 1,
                    },
                  ],
                  idempotencyKey: `race-${suffix}-${idx}`,
                  expiresAt,
                },
              });

              await reserveStockForCheckoutTx(tx, {
                checkoutId: checkout.id,
                items: [{ variantId, quantity: 1 }],
                expiresAt,
              });
              return checkout.id;
            });
          }),
        );

        const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
        const rejected = outcomes.filter((o) => o.status === 'rejected');

        expect(fulfilled).toHaveLength(10);
        expect(rejected).toHaveLength(40);
        for (const r of rejected) {
          expect(r.reason).toBeInstanceOf(AppError);
          expect((r.reason as AppError).code).toBe('INSUFFICIENT_STOCK');
        }

        const inv = await prisma.inventoryItem.findUniqueOrThrow({
          where: { variantId },
        });
        expect(inv.onHand).toBe(10);
        expect(inv.reserved).toBe(10);
      } finally {
        await prisma.product.delete({ where: { id: product.id } });
      }
    },
  );
});
