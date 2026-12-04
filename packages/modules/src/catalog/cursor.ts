import { AppError } from '@shopwave/shared';
import { z } from 'zod';

const cursorPayloadSchema = z.object({
  offset: z.number().int().min(0),
});

export function encodeCatalogCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ offset }), 'utf8').toString('base64url');
}

export function decodeCatalogCursor(cursor: string): number {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = cursorPayloadSchema.safeParse(JSON.parse(decoded));
    if (!parsed.success) {
      throw new Error('Invalid cursor structure');
    }
    return parsed.data.offset;
  } catch {
    throw new AppError('BAD_REQUEST', 'Invalid pagination cursor', 400);
  }
}
