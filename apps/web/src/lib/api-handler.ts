import { AppError } from '@shopwave/shared';
import { NextRequest, NextResponse } from 'next/server';
import { logger } from './logger';
import { resolveRequestId } from './request-id';

export function searchParamsToRecord(
  searchParams: URLSearchParams,
): Record<string, string> {
  const out: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

export async function withApiHandler(
  req: NextRequest,
  handler: (requestId: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const requestId = resolveRequestId(req);
  try {
    const response = await handler(requestId);
    response.headers.set('X-Request-Id', requestId);
    return response;
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json(error.toResponse(requestId), {
        status: error.statusCode,
        headers: { 'X-Request-Id': requestId },
      });
    }

    logger.error({ err: error, requestId, path: req.nextUrl.pathname }, 'Unhandled API error');
    const internal = new AppError(
      'INTERNAL_ERROR',
      'An unexpected error occurred',
      500,
    );
    return NextResponse.json(internal.toResponse(requestId), {
      status: 500,
      headers: { 'X-Request-Id': requestId },
    });
  }
}
