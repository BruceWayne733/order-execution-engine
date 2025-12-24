import { Queue, Worker } from 'bullmq';
import type Redis from 'ioredis';
import type { Env } from './config.js';
import type { ExecuteOrderRequest } from './types.js';

export interface OrderJobData {
  orderId: string;
  request: ExecuteOrderRequest;
}

export function getOrderQueueOpts() {
  return {
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential' as const, delay: 500 },
      removeOnComplete: 1000,
      removeOnFail: 1000
    }
  };
}

export function createOrderQueue(env: Env, redis: Redis): Queue<OrderJobData> {
  return new Queue<OrderJobData>(env.ORDER_QUEUE_NAME, {
    connection: redis,
    ...getOrderQueueOpts()
  });
}

export function isFinalAttempt(attemptsMade: number, attempts: number): boolean {
  // BullMQ attemptsMade is zero-based (0 on first run). Final attempt is attemptsMade === attempts - 1.
  return attemptsMade >= Math.max(0, attempts - 1);
}

export function createOrderWorker(opts: {
  env: Env;
  redis: Redis;
  handler: (data: OrderJobData, ctx: { attemptsMade: number; attempts: number }) => Promise<void>;
}): Worker<OrderJobData> {
  return new Worker<OrderJobData>(
    opts.env.ORDER_QUEUE_NAME,
    async (job) => {
      const attempts = typeof job.opts.attempts === 'number' ? job.opts.attempts : 1;
      await opts.handler(job.data, { attemptsMade: job.attemptsMade, attempts });
    },
    {
      connection: opts.redis,
      concurrency: 10
    }
  );
}
