import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { FakePgPool, FakeRedis, sampleOrderReq } from './fakes.js';

const env = {
  PORT: 0,
  HOST: '127.0.0.1',
  LOG_LEVEL: 'silent',
  REDIS_URL: 'redis://',
  DATABASE_URL: 'postgres://',
  ORDER_QUEUE_NAME: 'q'
};

describe('HTTP routes', () => {
  it('POST /api/orders/execute validates and returns orderId', async () => {
    const pool = new FakePgPool() as any;
    const redis = new FakeRedis() as any;
    const orderQueue = { add: async () => {} } as any;

    const app = await buildApp({ env, redis, pool, orderQueue });

    const res = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: sampleOrderReq()
    });

    expect(res.statusCode).toBe(202);
    const body = res.json();
    expect(body.orderId).toBeDefined();
    expect(body.wsUrl).toMatch(/orderId=/);

    await app.close();
  });

  it('POST /api/orders/execute rejects bad payload', async () => {
    const pool = new FakePgPool() as any;
    const redis = new FakeRedis() as any;
    const orderQueue = { add: async () => {} } as any;

    const app = await buildApp({ env, redis, pool, orderQueue });

    const res = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: { type: 'market', tokenIn: '', tokenOut: '', amountIn: -1, slippageBps: 99999 }
    });

    expect(res.statusCode).toBe(400);
    await app.close();
  });
});
