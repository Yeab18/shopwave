export const CATALOG_MODULE = 'catalog' as const;
export type ProductLifecycleStatus = 'draft' | 'published' | 'archived';

export {
  listCatalogProducts,
  getCatalogProductBySlug,
  getCategoryTree,
  searchCatalog,
  suggestCatalog,
} from './service.js';

export {
  adminListProducts,
  adminCreateProduct,
  adminUpdateProduct,
  adminCreateCategory,
  adminCreateProductSchema,
  adminUpdateProductSchema,
  adminCreateCategorySchema,
} from './admin-service.js';

export { buildCategoryTree, collectDescendantCategoryIds } from './tree.js';
export { encodeCatalogCursor, decodeCatalogCursor } from './cursor.js';

export {
  catalogSortSchema,
  listProductsQuerySchema,
  searchSuggestQuerySchema,
  type CatalogSort,
  type ListProductsQuery,
  type ParsedListProductsQuery,
  type StockAvailabilityStatus,
  type CategoryNode,
  type ProductCardDto,
  type ProductVariantDto,
  type ProductDetailDto,
  type SearchFacets,
  type ListProductsResult,
  type SearchSuggestItem,
} from './types.js';
