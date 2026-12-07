import { Prisma, prisma } from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import type { QuoteDiscountInput } from '../pricing/index.js';

export const PROMOTIONS_MODULE = 'promotions' as const;

export async function validatePromoCode(
  rawCode: string,
  subtotalCents: number,
): Promise<{ id: string; code: string; quoteInput: QuoteDiscountInput }> {
  const code = rawCode.trim().toUpperCase();
  const discount = await prisma.discount.findUnique({ where: { code } });
  if (!discount) {
    throw new AppError('NOT_FOUND', `Discount code '${code}' not found`, 404);
  }

  const now = new Date();
  if (!discount.isActive) {
    throw new AppError('BAD_REQUEST', 'Discount code is inactive', 400);
  }
  if (discount.startsAt && discount.startsAt > now) {
    throw new AppError('BAD_REQUEST', 'Discount code is not active yet', 400);
  }
  if (discount.endsAt && discount.endsAt < now) {
    throw new AppError('BAD_REQUEST', 'Discount code has expired', 400);
  }
  if (discount.maxUses !== null && discount.usedCount >= discount.maxUses) {
    throw new AppError('BAD_REQUEST', 'Discount code usage limit reached', 400);
  }
  if (subtotalCents < discount.minSubtotalCents) {
    throw new AppError(
      'BAD_REQUEST',
      'Order subtotal does not meet minimum requirement for this code',
      400,
    );
  }

  return {
    id: discount.id,
    code: discount.code,
    quoteInput: {
      type: discount.type,
      value: discount.value,
      minSubtotalCents: discount.minSubtotalCents,
    },
  };
}

export async function redeemDiscountTx(
  tx: Prisma.TransactionClient,
  params: {
    code: string;
    orderId: string;
    amountCents: number;
  },
): Promise<void> {
  if (params.amountCents <= 0) return;

  const code = params.code.trim().toUpperCase();
  const discount = await tx.discount.findUnique({ where: { code } });
  if (!discount) return;

  const updated = await tx.$executeRaw`
    UPDATE "discounts"
    SET "used_count" = "used_count" + 1
    WHERE "id" = ${discount.id}::uuid
      AND "is_active" = true
      AND ("max_uses" IS NULL OR "used_count" < "max_uses")
  `;

  if (updated !== 1) return;

  await tx.discountRedemption.upsert({
    where: {
      discountId_orderId: {
        discountId: discount.id,
        orderId: params.orderId,
      },
    },
    update: {},
    create: {
      discountId: discount.id,
      orderId: params.orderId,
      amountCents: params.amountCents,
    },
  });
}
