import { z } from 'zod';

export const catalogSortSchema = z
  .enum(['relevance', 'newest', 'price_asc', 'price_desc', 'rating'])
  .default('newest');

export type CatalogSort = z.infer<typeof catalogSortSchema>;

export const listProductsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  brand: z.string().trim().min(1).max(80).optional(),
  minPriceCents: z.coerce.number().int().min(0).optional(),
  maxPriceCents: z.coerce.number().int().min(0).optional(),
  inStockOnly: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .transform((v) => v === true || v === 'true' || v === '1')
    .optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: catalogSortSchema.optional().default('newest'),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  cursor: z.string().min(1).optional(),
});

export type ListProductsQuery = z.input<typeof listProductsQuerySchema>;
export type ParsedListProductsQuery = z.output<typeof listProductsQuerySchema>;

export const searchSuggestQuerySchema = z.object({
  q: z.string().trim().min(1).max(80),
  limit: z.coerce.number().int().min(1).max(12).default(6),
});

export type StockAvailabilityStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export interface CategoryNode {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  parentId: string | null;
  productCount: number;
  children: CategoryNode[];
}

export interface ProductCardDto {
  id: string;
  slug: string;
  title: string;
  brand: string;
  description: string;
  tags: string[];
  ratingAvg: number;
  reviewCount: number;
  primaryImage: {
    url: string;
    alt: string;
  } | null;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  defaultVariantId: string | null;
  defaultSku: string | null;
  availableStock: number;
  stockStatus: StockAvailabilityStatus;
  categories: Array<{ slug: string; name: string }>;
}

export interface ProductVariantDto {
  id: string;
  sku: string;
  title: string;
  priceCents: number;
  compareAtCents: number | null;
  currency: string;
  attributes: Record<string, string>;
  weightGrams: number | null;
  availableStock: number;
  lowStockThreshold: number;
  stockStatus: StockAvailabilityStatus;
}

export interface ProductDetailDto {
  id: string;
  slug: string;
  title: string;
  brand: string;
  description: string;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  ratingAvg: number;
  reviewCount: number;
  vendor: {
    slug: string;
    name: string;
  } | null;
  categories: Array<{ id: string; slug: string; name: string }>;
  images: Array<{
    id: string;
    url: string;
    alt: string;
    sortOrder: number;
  }>;
  variants: ProductVariantDto[];
  reviews: Array<{
    id: string;
    rating: number;
    title: string;
    body: string;
    authorName: string;
    isVerified: boolean;
    createdAt: string;
  }>;
}

export interface SearchFacets {
  brands: Array<{ name: string; count: number }>;
  priceRangeCents: { min: number; max: number };
}

export interface ListProductsResult {
  items: ProductCardDto[];
  nextCursor: string | null;
  facets?: SearchFacets;
  searchEngine: 'postgres' | 'meilisearch';
}

export interface SearchSuggestItem {
  id: string;
  slug: string;
  title: string;
  brand: string;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
}
