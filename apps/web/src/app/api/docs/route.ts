import { NextResponse } from 'next/server';

const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Shopwave Ecommerce API',
    version: '1.0.0',
    description:
      'Modular monolith REST API for Shopwave curated tech & desk gear storefront, checkout, and admin operations.',
  },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/health': {
      get: {
        summary: 'Service health check',
        tags: ['System'],
        responses: {
          '200': { description: 'Service is healthy' },
          '503': { description: 'Database check failed' },
        },
      },
    },
    '/products': {
      get: {
        summary: 'List published products with filters, sort, and cursor pagination',
        tags: ['Catalog'],
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'brand', in: 'query', schema: { type: 'string' } },
          { name: 'minPriceCents', in: 'query', schema: { type: 'integer' } },
          { name: 'maxPriceCents', in: 'query', schema: { type: 'integer' } },
          { name: 'inStockOnly', in: 'query', schema: { type: 'boolean' } },
          { name: 'minRating', in: 'query', schema: { type: 'number' } },
          {
            name: 'sort',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['relevance', 'newest', 'price_asc', 'price_desc', 'rating'],
            },
          },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
          { name: 'cursor', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Paginated product cards' },
          '400': { description: 'Invalid query parameters' },
        },
      },
    },
    '/products/{slug}': {
      get: {
        summary: 'Get published product detail with variants and inventory status',
        tags: ['Catalog'],
        parameters: [
          { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Product detail' },
          '404': { description: 'Product not found' },
        },
      },
    },
    '/categories': {
      get: {
        summary: 'Hierarchical category tree with published product counts',
        tags: ['Catalog'],
        responses: {
          '200': { description: 'Nested category tree' },
        },
      },
    },
    '/search': {
      get: {
        summary: 'Search products with facets and Meilisearch/PostgreSQL fallback',
        tags: ['Search'],
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'brand', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          '200': { description: 'Search results and facets' },
        },
      },
    },
    '/search/suggest': {
      get: {
        summary: 'Autocomplete product suggestions',
        tags: ['Search'],
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 6 } },
        ],
        responses: {
          '200': { description: 'Autocomplete suggestions' },
          '400': { description: 'Missing query' },
        },
      },
    },
  },
};

export async function GET() {
  return NextResponse.json(openApiSpec, {
    headers: {
      'Cache-Control': 'public, max-age=60',
    },
  });
}
