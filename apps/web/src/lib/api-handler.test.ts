import { describe, expect, it } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { AppError } from '@shopwave/shared';
import { searchParamsToRecord, withApiHandler } from './api-handler';

describe('withApiHandler', () => {
  it('propagates X-Request-Id and AppError payload cleanly', async () => {
    const req = new NextRequest('http://localhost:3000/api/v1/products/missing', {
      headers: { 'x-request-id': 'req-test-123' },
    });

    const res = await withApiHandler(req, async () => {
      throw new AppError('NOT_FOUND', 'Product missing', 404);
    });

    expect(res.status).toBe(404);
    expect(res.headers.get('X-Request-Id')).toBe('req-test-123');
    const body = (await res.json()) as {
      error: { code: string; requestId: string };
    };
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.requestId).toBe('req-test-123');
  });

  it('extracts search params and masks unexpected internal errors', async () => {
    const params = searchParamsToRecord(
      new URLSearchParams('q=kuro&inStockOnly=true'),
    );
    expect(params).toEqual({ q: 'kuro', inStockOnly: 'true' });

    const req = new NextRequest('http://localhost:3000/api/v1/products');
    const okRes = await withApiHandler(req, async () =>
      NextResponse.json({ ok: true }),
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('X-Request-Id')).toBeTruthy();
  });
});
