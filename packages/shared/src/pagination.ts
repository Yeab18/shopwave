import { z } from 'zod';

export const cursorPaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(24),
  cursor: z.string().min(1).optional(),
});

export type CursorPaginationInput = z.infer<typeof cursorPaginationSchema>;

export interface CursorPage<T> {
  items: T[];
  nextCursor: string | null;
}
