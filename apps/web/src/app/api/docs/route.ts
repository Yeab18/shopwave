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
    '/auth/register': {
      post: {
        summary: 'Create customer account and merge guest cart',
        tags: ['Auth'],
        responses: { '201': { description: 'Registered and signed in' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Sign in with email/password and merge guest cart',
        tags: ['Auth'],
        responses: { '200': { description: 'Signed in' }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Revoke active session cookie',
        tags: ['Auth'],
        responses: { '200': { description: 'Signed out' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Return current authenticated user or null',
        tags: ['Auth'],
        responses: { '200': { description: 'Session user status' } },
      },
    },
    '/auth/verify-email': {
      post: {
        summary: 'Confirm email verification token',
        tags: ['Auth'],
        responses: { '200': { description: 'Email verified' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        summary: 'Request password reset token',
        tags: ['Auth'],
        responses: { '200': { description: 'Reset requested' } },
      },
    },
    '/auth/reset-password': {
      post: {
        summary: 'Complete password reset with token',
        tags: ['Auth'],
        responses: { '200': { description: 'Password updated' } },
      },
    },
    '/cart': {
      get: {
        summary: 'Get server-validated cart with live price and stock checks',
        tags: ['Cart'],
        responses: { '200': { description: 'Validated cart' } },
      },
    },
    '/cart/items': {
      post: {
        summary: 'Add or upsert cart line item',
        tags: ['Cart'],
        responses: { '200': { description: 'Updated cart' } },
      },
    },
    '/cart/items/{id}': {
      patch: {
        summary: 'Set absolute cart line quantity (0 removes line)',
        tags: ['Cart'],
        responses: { '200': { description: 'Updated cart' } },
      },
      delete: {
        summary: 'Remove cart line item',
        tags: ['Cart'],
        responses: { '200': { description: 'Updated cart' } },
      },
    },
    '/cart/items/{id}/move-to-wishlist': {
      post: {
        summary: 'Move cart line item to signed-in user wishlist',
        tags: ['Cart'],
        responses: { '200': { description: 'Updated cart' } },
      },
    },
    '/cart/discount': {
      post: {
        summary: 'Apply discount code to cart',
        tags: ['Cart'],
        responses: { '200': { description: 'Discount applied' } },
      },
      delete: {
        summary: 'Clear discount code from cart',
        tags: ['Cart'],
        responses: { '200': { description: 'Discount removed' } },
      },
    },
    '/checkout': {
      post: {
        summary: 'Start checkout, reserve stock for 15 minutes, and create Stripe PaymentIntent',
        tags: ['Checkout'],
        responses: { '201': { description: 'Checkout session created' }, '409': { description: 'Insufficient stock' } },
      },
    },
    '/checkout/{id}': {
      get: {
        summary: 'Inspect checkout session state and linked order',
        tags: ['Checkout'],
        responses: { '200': { description: 'Checkout session' } },
      },
    },
    '/checkout/{id}/quote': {
      post: {
        summary: 'Recalculate shipping, tax, and discount quote on an open checkout session',
        tags: ['Checkout'],
        responses: { '200': { description: 'Updated checkout quote' } },
      },
    },
    '/webhooks/stripe': {
      post: {
        summary: 'Receive and idempotently process Stripe webhook events',
        tags: ['Payments'],
        responses: { '200': { description: 'Webhook accepted' }, '400': { description: 'Invalid signature' } },
      },
    },
    '/orders': {
      get: {
        summary: 'List authenticated customer orders (cursor-paginated)',
        tags: ['Orders'],
        responses: { '200': { description: 'Customer orders' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/orders/{id}': {
      get: {
        summary: 'Get order details and status history',
        tags: ['Orders'],
        responses: { '200': { description: 'Order detail' }, '403': { description: 'Forbidden' } },
      },
    },
    '/admin/metrics': {
      get: {
        summary: 'Admin dashboard KPIs, conversion funnel, top products, most-wishlisted',
        tags: ['Admin'],
        responses: { '200': { description: 'Dashboard metrics' }, '403': { description: 'Forbidden' } },
      },
    },
    '/admin/products': {
      get: { summary: 'List all catalog products (admin)', tags: ['Admin'], responses: { '200': { description: 'Products' } } },
      post: { summary: 'Create product with initial variant and inventory', tags: ['Admin'], responses: { '201': { description: 'Created' } } },
    },
    '/admin/products/{id}': {
      patch: { summary: 'Update product, status, pricing, or soft delete', tags: ['Admin'], responses: { '200': { description: 'Updated' } } },
    },
    '/admin/inventory': {
      get: { summary: 'List inventory levels and low-stock alerts', tags: ['Admin'], responses: { '200': { description: 'Inventory list' } } },
    },
    '/admin/inventory/{variantId}/adjust': {
      post: { summary: 'Atomically adjust stock with reason and audit log', tags: ['Admin'], responses: { '200': { description: 'Adjusted' } } },
    },
    '/admin/orders': {
      get: { summary: 'List all orders with status filter', tags: ['Admin'], responses: { '200': { description: 'Order queue' } } },
    },
    '/admin/orders/{id}/status': {
      patch: { summary: 'Transition order state via state machine', tags: ['Admin'], responses: { '200': { description: 'Transitioned' } } },
    },
    '/admin/orders/{id}/refund': {
      post: { summary: 'Refund order via Stripe and record audit trail', tags: ['Admin'], responses: { '200': { description: 'Refunded' } } },
    },
    '/admin/discounts': {
      get: { summary: 'List promo codes', tags: ['Admin'], responses: { '200': { description: 'Discounts' } } },
      post: { summary: 'Create promo code', tags: ['Admin'], responses: { '201': { description: 'Created' } } },
    },
    '/admin/audit-logs': {
      get: { summary: 'Query append-only admin audit log', tags: ['Admin'], responses: { '200': { description: 'Audit logs' } } },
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
