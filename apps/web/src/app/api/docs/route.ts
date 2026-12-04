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
          '200': {
            description: 'Service is healthy',
          },
          '503': {
            description: 'Database check failed',
          },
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
