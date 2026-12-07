import { Prisma, prisma, ProductStatus } from '@shopwave/db';
import { AppError } from '@shopwave/shared';
import { z } from 'zod';
import { requireRole, type AuthSession } from '../identity/index.js';
import { availableStock } from '../inventory/index.js';

export const adminCreateProductSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  brand: z.string().trim().min(1).max(80),
  description: z.string().trim().min(10).max(4000),
  tags: z.array(z.string().trim().min(1)).default([]),
  categoryId: z.string().uuid().optional(),
  status: z.enum(['draft', 'published', 'archived']).default('draft'),
  variant: z.object({
    sku: z.string().trim().min(2).max(60),
    title: z.string().trim().min(1).max(120),
    priceCents: z.coerce.number().int().min(100),
    compareAtCents: z.coerce.number().int().min(100).nullable().optional(),
    initialStock: z.coerce.number().int().min(0).default(0),
    lowStockThreshold: z.coerce.number().int().min(0).default(5),
  }),
});

export const adminUpdateProductSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  brand: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().min(10).max(4000).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  softDelete: z.boolean().optional(),
  variantPriceUpdate: z
    .object({
      variantId: z.string().uuid(),
      priceCents: z.coerce.number().int().min(100),
      compareAtCents: z.coerce.number().int().min(100).nullable().optional(),
    })
    .optional(),
});

export const adminCreateCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(400).optional(),
  parentId: z.string().uuid().nullable().optional(),
});

export async function adminListProducts(
  session: AuthSession | null,
  params?: { status?: ProductStatus },
) {
  requireRole(session, ['admin', 'super_admin']);

  const products = await prisma.product.findMany({
    where: {
      deletedAt: null,
      ...(params?.status ? { status: params.status } : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      categories: { include: { category: { select: { id: true, name: true, slug: true } } } },
      variants: {
        include: { inventoryItem: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  return products.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    brand: p.brand,
    status: p.status,
    updatedAt: p.updatedAt.toISOString(),
    categories: p.categories.map((c) => c.category),
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      title: v.title,
      priceCents: v.priceCents,
      compareAtCents: v.compareAtCents,
      currency: v.currency,
      onHand: v.inventoryItem?.onHand ?? 0,
      reserved: v.inventoryItem?.reserved ?? 0,
      available: availableStock(
        v.inventoryItem?.onHand ?? 0,
        v.inventoryItem?.reserved ?? 0,
      ),
    })),
  }));
}

export async function adminCreateProduct(
  session: AuthSession | null,
  rawInput: z.input<typeof adminCreateProductSchema>,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  const parsed = adminCreateProductSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid product payload',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }
  const input = parsed.data;

  try {
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          slug: input.slug,
          title: input.title,
          brand: input.brand,
          description: input.description,
          tags: input.tags,
          status: input.status as ProductStatus,
          ...(input.categoryId
            ? {
                categories: {
                  create: { categoryId: input.categoryId },
                },
              }
            : {}),
          variants: {
            create: {
              sku: input.variant.sku,
              title: input.variant.title,
              priceCents: input.variant.priceCents,
              compareAtCents: input.variant.compareAtCents ?? null,
              inventoryItem: {
                create: {
                  onHand: input.variant.initialStock,
                  reserved: 0,
                  lowStockThreshold: input.variant.lowStockThreshold,
                },
              },
            },
          },
        },
        include: { variants: { include: { inventoryItem: true } } },
      });

      await tx.auditLog.create({
        data: {
          actorId: authed.user.id,
          action: 'catalog.product_created',
          entityType: 'product',
          entityId: product.id,
          metadata: { slug: product.slug, sku: input.variant.sku },
          requestId,
        },
      });

      await tx.outboxEvent.create({
        data: {
          type: 'catalog.product_upserted',
          payload: { productId: product.id, slug: product.slug },
        },
      });

      return product;
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new AppError(
        'CONFLICT',
        'A product with that slug or variant SKU already exists',
        409,
      );
    }
    throw err;
  }
}

export async function adminUpdateProduct(
  session: AuthSession | null,
  productId: string,
  rawInput: z.input<typeof adminUpdateProductSchema>,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  const parsed = adminUpdateProductSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid product update payload',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }
  const input = parsed.data;

  const existing = await prisma.product.findUnique({ where: { id: productId } });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Product not found', 404);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id: productId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.brand !== undefined ? { brand: input.brand } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.status !== undefined
          ? { status: input.status as ProductStatus }
          : {}),
        ...(input.softDelete ? { deletedAt: new Date() } : {}),
      },
    });

    if (input.variantPriceUpdate) {
      await tx.variant.updateMany({
        where: {
          id: input.variantPriceUpdate.variantId,
          productId,
        },
        data: {
          priceCents: input.variantPriceUpdate.priceCents,
          ...(input.variantPriceUpdate.compareAtCents !== undefined
            ? { compareAtCents: input.variantPriceUpdate.compareAtCents }
            : {}),
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: authed.user.id,
        action: input.softDelete
          ? 'catalog.product_deleted'
          : 'catalog.product_updated',
        entityType: 'product',
        entityId: productId,
        metadata: input as unknown as Prisma.InputJsonValue,
        requestId,
      },
    });

    await tx.outboxEvent.create({
      data: {
        type: 'catalog.product_upserted',
        payload: { productId: updated.id, slug: updated.slug },
      },
    });

    return updated;
  });
}

export async function adminCreateCategory(
  session: AuthSession | null,
  rawInput: z.input<typeof adminCreateCategorySchema>,
  requestId?: string,
) {
  const authed = requireRole(session, ['admin', 'super_admin']);
  const parsed = adminCreateCategorySchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid category payload',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const cat = await tx.category.create({
        data: {
          name: parsed.data.name,
          slug: parsed.data.slug,
          description: parsed.data.description,
          parentId: parsed.data.parentId ?? null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: authed.user.id,
          action: 'catalog.category_created',
          entityType: 'category',
          entityId: cat.id,
          metadata: { slug: cat.slug },
          requestId,
        },
      });
      return cat;
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new AppError('CONFLICT', 'Category slug already exists', 409);
    }
    throw err;
  }
}
