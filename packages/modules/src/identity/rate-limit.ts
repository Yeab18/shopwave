import IORedis from 'ioredis';
import { AppError } from '@shopwave/shared';

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();
let redisClient: IORedis | null = null;
let redisAttempted = false;

function getRedisClient(): IORedis | null {
  if (process.env.NODE_ENV === 'test' || !process.env.REDIS_URL) {
    return null;
  }
  if (!redisAttempted) {
    redisAttempted = true;
    redisClient = new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 500,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    redisClient.on('error', () => {
      // Graceful fallback to in-memory limiter if Redis is unavailable
    });
  }
  return redisClient;
}

export async function consumeRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number }> {
  const client = getRedisClient();
  if (client) {
    try {
      if (client.status === 'wait') {
        await client.connect();
      }
      const count = await client.incr(params.key);
      if (count === 1) {
        await client.expire(params.key, params.windowSeconds);
      }
      return {
        allowed: count <= params.limit,
        remaining: Math.max(0, params.limit - count),
      };
    } catch {
      // Fall through to in-memory limiter
    }
  }

  const now = Date.now();
  const existing = memoryBuckets.get(params.key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(params.key, {
      count: 1,
      resetAt: now + params.windowSeconds * 1000,
    });
    return { allowed: true, remaining: Math.max(0, params.limit - 1) };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= params.limit,
    remaining: Math.max(0, params.limit - existing.count),
  };
}

export async function resetRateLimitKey(key: string): Promise<void> {
  memoryBuckets.delete(key);
  const client = getRedisClient();
  if (client && client.status === 'ready') {
    try {
      await client.del(key);
    } catch {
      // Ignore Redis errors on reset
    }
  }
}

export async function assertRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
  message?: string;
}): Promise<void> {
  const res = await consumeRateLimit(params);
  if (!res.allowed) {
    throw new AppError(
      'RATE_LIMITED',
      params.message ?? 'Too many attempts. Please try again later.',
      429,
    );
  }
}

export function clearMemoryRateLimitsForTest(): void {
  memoryBuckets.clear();
}
