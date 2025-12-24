import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import type { Queue } from 'bullmq';
import type Redis from 'ioredis';
import type pg from 'pg';

import type { Env } from './config.js';
import type { OrderJobData } from './queue.js';
import { registerOrderRoutes } from './routes/orders.js';
import { WsHub } from './wsHub.js';
import { OrderStore } from './orderStore.js';

export type AppDeps = {
  env: Env;
  redis: Redis;
  pool: pg.Pool;
  orderQueue: Queue<OrderJobData>;
};

declare module 'fastify' {
  interface FastifyInstance {
    env: Env;
    redis: Redis;
    pool: pg.Pool;
    orderQueue: Queue<OrderJobData>;
    orderStore: OrderStore;
    wsHub: WsHub;
  }
}

export async function buildApp(deps: AppDeps) {
  const app = Fastify({ logger: { level: deps.env.LOG_LEVEL } });

  await app.register(websocket);

  app.decorate('env', deps.env);
  app.decorate('redis', deps.redis);
  app.decorate('pool', deps.pool);
  app.decorate('orderQueue', deps.orderQueue);

  app.decorate('wsHub', new WsHub());
  app.decorate('orderStore', new OrderStore(deps.pool, deps.redis));

  await registerOrderRoutes(app);

  app.get('/health', async () => ({ ok: true }));

  return app;
}
