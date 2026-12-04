import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';

export function resolveRequestId(req: NextRequest): string {
  return req.headers.get('x-request-id') ?? randomUUID();
}
