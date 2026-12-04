import { AppError } from '@shopwave/shared';
import { decodeCatalogCursor, encodeCatalogCursor } from './cursor.js';
import {
  findAllCategoriesWithCounts,
  findAutocompleteSuggestions,
  findPublishedProductBySlug,
  findPublishedProducts,
  findSearchFacets,
} from './repository.js';
import { buildCategoryTree, collectDescendantCategoryIds } from './tree.js';
import {
  listProductsQuerySchema,
  searchSuggestQuerySchema,
  type CategoryNode,
  type ListProductsQuery,
  type ListProductsResult,
  type ProductDetailDto,
  type SearchSuggestItem,
} from './types.js';

async function tryMeilisearchIds(q: string): Promise<string[] | null> {
  const host = process.env.MEILISEARCH_HOST;
  const enabled = process.env.MEILISEARCH_ENABLED === 'true';
  if (!host || !enabled) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 750);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (process.env.MEILISEARCH_API_KEY) {
      headers.Authorization = `Bearer ${process.env.MEILISEARCH_API_KEY}`;
    }

    const res = await fetch(`${host.replace(/\/$/, '')}/indexes/products/search`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ q, limit: 100, attributesToRetrieve: ['id'] }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { hits?: Array<{ id?: string }> };
    if (!Array.isArray(data.hits)) return null;
    return data.hits
      .map((h) => h.id)
      .filter((id): id is string => typeof id === 'string');
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function listCatalogProducts(
  rawQuery: ListProductsQuery,
  options?: { includeFacets?: boolean },
): Promise<ListProductsResult> {
  const parsed = listProductsQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Invalid catalog query parameters',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  const query = parsed.data;
  if (
    query.minPriceCents !== undefined &&
    query.maxPriceCents !== undefined &&
    query.minPriceCents > query.maxPriceCents
  ) {
    throw new AppError(
      'BAD_REQUEST',
      'minPriceCents cannot exceed maxPriceCents',
      400,
    );
  }

  const offset = query.cursor ? decodeCatalogCursor(query.cursor) : 0;

  let categoryIds: string[] | null = null;
  if (query.category) {
    const allCategories = await findAllCategoriesWithCounts();
    categoryIds = collectDescendantCategoryIds(allCategories, query.category);
    if (categoryIds.length === 0) {
      return {
        items: [],
        nextCursor: null,
        searchEngine: 'postgres',
        ...(options?.includeFacets ? { facets: await findSearchFacets() } : {}),
      };
    }
  }

  const meiliIds = query.q ? await tryMeilisearchIds(query.q) : null;

  const [{ items, hasMore }, facets] = await Promise.all([
    findPublishedProducts({
      query,
      categoryIds,
      offset,
      meiliOrderedIds: meiliIds ?? undefined,
    }),
    options?.includeFacets ? findSearchFacets() : Promise.resolve(undefined),
  ]);

  return {
    items,
    nextCursor: hasMore ? encodeCatalogCursor(offset + query.limit) : null,
    searchEngine: meiliIds ? 'meilisearch' : 'postgres',
    ...(facets ? { facets } : {}),
  };
}

export async function getCatalogProductBySlug(
  slug: string,
): Promise<ProductDetailDto> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) {
    throw new AppError('BAD_REQUEST', 'Product slug is required', 400);
  }

  const product = await findPublishedProductBySlug(cleanSlug);
  if (!product) {
    throw new AppError(
      'NOT_FOUND',
      `Product '${cleanSlug}' was not found`,
      404,
    );
  }

  return product;
}

export async function getCategoryTree(): Promise<CategoryNode[]> {
  const rows = await findAllCategoriesWithCounts();
  return buildCategoryTree(rows);
}

export async function searchCatalog(
  rawQuery: ListProductsQuery,
): Promise<ListProductsResult> {
  return listCatalogProducts(
    {
      ...rawQuery,
      sort: rawQuery.sort ?? (rawQuery.q ? 'relevance' : 'newest'),
    },
    { includeFacets: true },
  );
}

export async function suggestCatalog(rawQuery: {
  q?: string;
  limit?: number | string;
}): Promise<SearchSuggestItem[]> {
  const parsed = searchSuggestQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new AppError(
      'BAD_REQUEST',
      'Query parameter q is required',
      400,
      parsed.error.flatten().fieldErrors,
    );
  }
  return findAutocompleteSuggestions(parsed.data.q, parsed.data.limit);
}
