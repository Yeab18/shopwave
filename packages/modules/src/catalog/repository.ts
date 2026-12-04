import { Prisma, prisma, ProductStatus, ReviewStatus } from '@shopwave/db';
import { availableStock } from '../inventory/index.js';
import type { FlatCategoryRecord } from './tree.js';
import type {
  ParsedListProductsQuery,
  ProductCardDto,
  ProductDetailDto,
  SearchFacets,
  SearchSuggestItem,
  StockAvailabilityStatus,
} from './types.js';

export function deriveStockStatus(
  available: number,
  lowStockThreshold: number,
): StockAvailabilityStatus {
  if (available <= 0) return 'out_of_stock';
  if (available <= lowStockThreshold) return 'low_stock';
  return 'in_stock';
}

export async function findAllCategoriesWithCounts(): Promise<FlatCategoryRecord[]> {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          products: {
            where: {
              product: {
                status: ProductStatus.published,
                deletedAt: null,
              },
            },
          },
        },
      },
    },
  });

  return categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    productCount: c._count.products,
  }));
}

function buildProductWhere(
  query: ParsedListProductsQuery,
  categoryIds: readonly string[] | null,
  matchedIds?: readonly string[],
): Prisma.ProductWhereInput {
  const andClauses: Prisma.ProductWhereInput[] = [
    { status: ProductStatus.published },
    { deletedAt: null },
  ];

  if (matchedIds) {
    andClauses.push({ id: { in: [...matchedIds] } });
  } else if (query.q) {
    const term = query.q;
    andClauses.push({
      OR: [
        { title: { contains: term, mode: 'insensitive' } },
        { brand: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { tags: { has: term.toLowerCase() } },
        {
          variants: {
            some: {
              isActive: true,
              sku: { contains: term, mode: 'insensitive' },
            },
          },
        },
      ],
    });
  }

  if (categoryIds && categoryIds.length > 0) {
    andClauses.push({
      categories: {
        some: {
          categoryId: { in: [...categoryIds] },
        },
      },
    });
  }

  if (query.brand) {
    andClauses.push({
      brand: { equals: query.brand, mode: 'insensitive' },
    });
  }

  if (query.minRating !== undefined) {
    andClauses.push({
      ratingAvg: { gte: query.minRating },
    });
  }

  if (
    query.minPriceCents !== undefined ||
    query.maxPriceCents !== undefined ||
    query.inStockOnly
  ) {
    const priceFilter: Prisma.IntFilter = {};
    if (query.minPriceCents !== undefined) priceFilter.gte = query.minPriceCents;
    if (query.maxPriceCents !== undefined) priceFilter.lte = query.maxPriceCents;

    andClauses.push({
      variants: {
        some: {
          isActive: true,
          ...(query.minPriceCents !== undefined || query.maxPriceCents !== undefined
            ? { priceCents: priceFilter }
            : {}),
          ...(query.inStockOnly
            ? {
                inventoryItem: {
                  is: {
                    onHand: { gt: 0 },
                  },
                },
              }
            : {}),
        },
      },
    });
  }

  return { AND: andClauses };
}

function scoreRelevance(
  title: string,
  brand: string,
  tags: readonly string[],
  term: string,
): number {
  const q = term.toLowerCase();
  const t = title.toLowerCase();
  const b = brand.toLowerCase();
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;
  if (b.includes(q)) return 40;
  if (tags.some((tag) => tag.toLowerCase().includes(q))) return 30;
  return 10;
}

export async function findPublishedProducts(params: {
  query: ParsedListProductsQuery;
  categoryIds: readonly string[] | null;
  offset: number;
  meiliOrderedIds?: readonly string[];
}): Promise<{ items: ProductCardDto[]; hasMore: boolean }> {
  const where = buildProductWhere(
    params.query,
    params.categoryIds,
    params.meiliOrderedIds,
  );

  const rows = await prisma.product.findMany({
    where,
    include: {
      images: {
        orderBy: { sortOrder: 'asc' },
        take: 1,
      },
      categories: {
        include: {
          category: { select: { slug: true, name: true } },
        },
      },
      variants: {
        where: { isActive: true },
        orderBy: { priceCents: 'asc' },
        include: {
          inventoryItem: true,
        },
      },
    },
  });

  const mapped = rows
    .filter((product) => product.variants.length > 0)
    .map((product) => {
      const primaryVariant = product.variants[0]!;
      const totalAvailable = product.variants.reduce((sum, v) => {
        const onHand = v.inventoryItem?.onHand ?? 0;
        const reserved = v.inventoryItem?.reserved ?? 0;
        return sum + availableStock(onHand, reserved);
      }, 0);
      const minThreshold = product.variants.reduce(
        (min, v) => Math.min(min, v.inventoryItem?.lowStockThreshold ?? 5),
        Number.MAX_SAFE_INTEGER,
      );

      return {
        createdAt: product.createdAt,
        card: {
          id: product.id,
          slug: product.slug,
          title: product.title,
          brand: product.brand,
          description: product.description,
          tags: product.tags,
          ratingAvg: product.ratingAvg,
          reviewCount: product.reviewCount,
          primaryImage: product.images[0]
            ? { url: product.images[0].url, alt: product.images[0].alt }
            : null,
          priceCents: primaryVariant.priceCents,
          compareAtCents: primaryVariant.compareAtCents,
          currency: primaryVariant.currency,
          defaultVariantId: primaryVariant.id,
          defaultSku: primaryVariant.sku,
          availableStock: totalAvailable,
          stockStatus: deriveStockStatus(
            totalAvailable,
            minThreshold === Number.MAX_SAFE_INTEGER ? 5 : minThreshold,
          ),
          categories: product.categories.map((c) => ({
            slug: c.category.slug,
            name: c.category.name,
          })),
        } satisfies ProductCardDto,
      };
    })
    .filter((entry) =>
      params.query.inStockOnly ? entry.card.availableStock > 0 : true,
    );

  const meiliRank = new Map<string, number>();
  if (params.meiliOrderedIds) {
    params.meiliOrderedIds.forEach((id, index) => meiliRank.set(id, index));
  }

  mapped.sort((a, b) => {
    switch (params.query.sort) {
      case 'price_asc':
        return (
          a.card.priceCents - b.card.priceCents ||
          a.card.id.localeCompare(b.card.id)
        );
      case 'price_desc':
        return (
          b.card.priceCents - a.card.priceCents ||
          a.card.id.localeCompare(b.card.id)
        );
      case 'rating':
        return (
          b.card.ratingAvg - a.card.ratingAvg ||
          b.card.reviewCount - a.card.reviewCount ||
          a.card.id.localeCompare(b.card.id)
        );
      case 'relevance':
        if (params.meiliOrderedIds) {
          return (
            (meiliRank.get(a.card.id) ?? Number.MAX_SAFE_INTEGER) -
            (meiliRank.get(b.card.id) ?? Number.MAX_SAFE_INTEGER)
          );
        }
        if (params.query.q) {
          return (
            scoreRelevance(
              b.card.title,
              b.card.brand,
              b.card.tags,
              params.query.q,
            ) -
              scoreRelevance(
                a.card.title,
                a.card.brand,
                a.card.tags,
                params.query.q,
              ) || b.createdAt.getTime() - a.createdAt.getTime()
          );
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      case 'newest':
      default:
        return (
          b.createdAt.getTime() - a.createdAt.getTime() ||
          a.card.id.localeCompare(b.card.id)
        );
    }
  });

  const sliced = mapped.slice(
    params.offset,
    params.offset + params.query.limit + 1,
  );
  const hasMore = sliced.length > params.query.limit;
  const items = sliced.slice(0, params.query.limit).map((e) => e.card);

  return { items, hasMore };
}

export async function findPublishedProductBySlug(
  slug: string,
): Promise<ProductDetailDto | null> {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: ProductStatus.published,
      deletedAt: null,
    },
    include: {
      vendor: { select: { slug: true, name: true } },
      categories: {
        include: {
          category: { select: { id: true, slug: true, name: true } },
        },
      },
      images: { orderBy: { sortOrder: 'asc' } },
      variants: {
        where: { isActive: true },
        orderBy: { priceCents: 'asc' },
        include: { inventoryItem: true },
      },
      reviews: {
        where: { status: ReviewStatus.approved },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          user: { select: { name: true } },
        },
      },
    },
  });

  if (!product) return null;

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    brand: product.brand,
    description: product.description,
    tags: product.tags,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    ratingAvg: product.ratingAvg,
    reviewCount: product.reviewCount,
    vendor: product.vendor,
    categories: product.categories.map((c) => c.category),
    images: product.images.map((img) => ({
      id: img.id,
      url: img.url,
      alt: img.alt,
      sortOrder: img.sortOrder,
    })),
    variants: product.variants.map((v) => {
      const onHand = v.inventoryItem?.onHand ?? 0;
      const reserved = v.inventoryItem?.reserved ?? 0;
      const threshold = v.inventoryItem?.lowStockThreshold ?? 5;
      const available = availableStock(onHand, reserved);
      const attrs =
        typeof v.attributes === 'object' &&
        v.attributes !== null &&
        !Array.isArray(v.attributes)
          ? Object.fromEntries(
              Object.entries(v.attributes).map(([k, val]) => [k, String(val)]),
            )
          : {};

      return {
        id: v.id,
        sku: v.sku,
        title: v.title,
        priceCents: v.priceCents,
        compareAtCents: v.compareAtCents,
        currency: v.currency,
        attributes: attrs,
        weightGrams: v.weightGrams,
        availableStock: available,
        lowStockThreshold: threshold,
        stockStatus: deriveStockStatus(available, threshold),
      };
    }),
    reviews: product.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      title: r.title,
      body: r.body,
      authorName: r.user.name ?? 'Verified Shopper',
      isVerified: r.isVerified,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function findSearchFacets(): Promise<SearchFacets> {
  const [brandRows, priceAgg] = await Promise.all([
    prisma.product.groupBy({
      by: ['brand'],
      where: { status: ProductStatus.published, deletedAt: null },
      _count: { _all: true },
      orderBy: { brand: 'asc' },
    }),
    prisma.variant.aggregate({
      where: {
        isActive: true,
        product: { status: ProductStatus.published, deletedAt: null },
      },
      _min: { priceCents: true },
      _max: { priceCents: true },
    }),
  ]);

  return {
    brands: brandRows.map((row) => ({
      name: row.brand,
      count: row._count._all,
    })),
    priceRangeCents: {
      min: priceAgg._min.priceCents ?? 0,
      max: priceAgg._max.priceCents ?? 0,
    },
  };
}

export async function findAutocompleteSuggestions(
  q: string,
  limit: number,
): Promise<SearchSuggestItem[]> {
  const products = await prisma.product.findMany({
    where: {
      status: ProductStatus.published,
      deletedAt: null,
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
        {
          variants: {
            some: {
              isActive: true,
              sku: { contains: q, mode: 'insensitive' },
            },
          },
        },
      ],
    },
    take: limit,
    orderBy: { title: 'asc' },
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      variants: { where: { isActive: true }, orderBy: { priceCents: 'asc' }, take: 1 },
    },
  });

  return products
    .filter((p) => p.variants.length > 0)
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      priceCents: p.variants[0]!.priceCents,
      currency: p.variants[0]!.currency,
      imageUrl: p.images[0]?.url ?? null,
    }));
}
