import dotenv from 'dotenv';

dotenv.config({ override: true });

import { getEnv } from './config.js';
import { createRedis } from './redis.js';
import { createPgPool, migrate } from './db.js';
import { createOrderQueue, createOrderWorker } from './queue.js';
import { buildApp } from './app.js';
import { OrderProcessor } from './orderProcessor.js';

async function main() {
  const env = getEnv();
  const redis = createRedis(env);
  const pool = createPgPool(env);

  await migrate(pool);

  const orderQueue = createOrderQueue(env, redis);

  const app = await buildApp({ env, redis, pool, orderQueue });

  const processor = new OrderProcessor(app.orderStore, app.wsHub, app.log);

  createOrderWorker({
    env,
    redis,
    handler: async ({ orderId, request }, ctx) => {
      try {
        await processor.process(orderId, request);
      } catch (err: any) {
        // Important: BullMQ will retry automatically. We only mark the order as failed after the final attempt.
        const message = err?.message ? String(err.message) : 'unknown error';
        const finalAttempt = ctx.attemptsMade >= ctx.attempts - 1;

        if (finalAttempt) {
          await app.orderStore.updateStatus(orderId, 'failed', { error: message });
          app.wsHub.publish(orderId, { orderId, status: 'failed', ts: Date.now(), error: message });
        } else {
          app.log.warn({ orderId, attemptsMade: ctx.attemptsMade, attempts: ctx.attempts, err: message }, 'order failed; will retry');
        }

        throw err;
      }
    }
  });

  await app.listen({ port: env.PORT, host: env.HOST });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
