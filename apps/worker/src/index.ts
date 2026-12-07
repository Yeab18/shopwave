import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import pino from 'pino';
import { parseServerEnv } from '@shopwave/config';
import { prisma } from '@shopwave/db';
import {
  dispatchOutboxNotification,
  purgeExpiredCarts,
  releaseExpiredReservations,
} from '@shopwave/modules';

const logger = pino({
  name: 'shopwave-worker',
  level: process.env.LOG_LEVEL ?? 'info',
});

export const OUTBOX_QUEUE_NAME = 'shopwave-outbox';

export async function processPendingOutboxEvents(): Promise<number> {
  const pending = await prisma.outboxEvent.findMany({
    where: { processedAt: null, attempts: { lt: 5 } },
    orderBy: { createdAt: 'asc' },
    take: 50,
  });

  let processed = 0;
  for (const event of pending) {
    try {
      const payload =
        typeof event.payload === 'object' && event.payload !== null
          ? (event.payload as Record<string, unknown>)
          : {};
      const delivery = await dispatchOutboxNotification({
        id: event.id,
        type: event.type,
        payload,
      });
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { processedAt: new Date() },
      });
      logger.info(
        { eventId: event.id, type: event.type, channel: delivery.channel },
        'Outbox event delivered',
      );
      processed += 1;
    } catch (err) {
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { attempts: { increment: 1 } },
      });
      logger.error({ eventId: event.id, err }, 'Failed to process outbox event');
    }
  }

  return processed;
}

async function bootstrap() {
  const env = parseServerEnv();
  const connection = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
  });

  const outboxQueue = new Queue(OUTBOX_QUEUE_NAME, { connection });
  await outboxQueue.upsertJobScheduler(
    'outbox-and-cleanup-tick',
    { every: 15_000 },
    { name: 'tick' },
  );

  const worker = new Worker(
    OUTBOX_QUEUE_NAME,
    async (job) => {
      const [outboxCount, releasedCheckouts, purgedCarts] = await Promise.all([
        processPendingOutboxEvents(),
        releaseExpiredReservations(),
        purgeExpiredCarts(),
      ]);

      if (outboxCount > 0 || releasedCheckouts > 0 || purgedCarts > 0) {
        logger.info(
          {
            jobId: job.id,
            outboxCount,
            releasedCheckouts,
            purgedCarts,
          },
          'Worker tick completed',
        );
      }
    },
    { connection },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Worker job failed');
  });

  logger.info('Shopwave worker initialized');

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down worker');
    await worker.close();
    await outboxQueue.close();
    await connection.quit();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

if (process.env.NODE_ENV !== 'test') {
  bootstrap().catch((err) => {
    logger.error({ err }, 'Worker failed to start');
    process.exit(1);
  });
}
