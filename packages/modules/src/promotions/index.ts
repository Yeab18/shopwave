import { DiscountType, Prisma, prisma } from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import { z } from 'zod';
import { requireRole, type AuthSession } from '../identity/index.js';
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

export const adminCreateDiscountSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((s) => s.toUpperCase()),
  type: z.enum(['percentage', 'fixed_amount']),
  value: z.coerce.number().int().min(1),
  minSubtotalCents: z.coerce.number().int().min(0).default(0),
  maxUses: z.coerce.number().int().min(1).nullable().optional(),
});

export async function adminListDiscounts(session: AuthSession | null) {
  requireRole(session, ['admin', 'super_admin']);
  const rows = await prisma.discount.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return rows.map((d) => ({
    id: d.id,
    code: d.code,
    type: d.type,
    value: d.value,
    minSubtotalCents: d.minSubtotalCents,
    maxUses: d.maxUses,
    usedCount: d.usedCount,
    isActive: d.isActive,
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function adminCreateDiscount(
  session: AuthSession | null,
  rawInput: z.input<typeof adminCreateDiscountSchema>,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  const parsed = adminCreateDiscountSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid discount payload',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.discount.create({
        data: {
          code: parsed.data.code,
          type: parsed.data.type as DiscountType,
          value: parsed.data.value,
          minSubtotalCents: parsed.data.minSubtotalCents,
          maxUses: parsed.data.maxUses ?? null,
          isActive: true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: authed.user.id,
          action: 'promotions.discount_created',
          entityType: 'discount',
          entityId: created.id,
          metadata: { code: created.code, type: created.type, value: created.value },
          requestId,
        },
      });
      return created;
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new AppError('CONFLICT', 'Discount code already exists', 409);
    }
    throw err;
  }
}

export async function adminToggleDiscount(
  session: AuthSession | null,
  discountId: string,
  isActive: boolean,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.discount.update({
      where: { id: discountId },
      data: { isActive },
    });
    await tx.auditLog.create({
      data: {
        actorId: authed.user.id,
        action: 'promotions.discount_toggled',
        entityType: 'discount',
        entityId: discountId,
        metadata: { code: updated.code, isActive },
        requestId,
      },
    });
    return updated;
  });
}
