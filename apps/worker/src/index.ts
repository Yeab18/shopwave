import { Worker, Queue } from 'bullmq';
import IORedis from 'ioredis';
import pino from 'pino';
import { parseServerEnv } from '@shopwave/config';

const logger = pino({
  name: 'shopwave-worker',
  level: process.env.LOG_LEVEL ?? 'info',
});

export const OUTBOX_QUEUE_NAME = 'shopwave-outbox';

async function bootstrap() {
  const env = parseServerEnv();
  const connection = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
  });

  const outboxQueue = new Queue(OUTBOX_QUEUE_NAME, { connection });
  const worker = new Worker(
    OUTBOX_QUEUE_NAME,
    async (job) => {
      logger.info({ jobId: job.id, name: job.name }, 'Processed outbox job');
    },
    { connection },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Outbox job failed');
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
