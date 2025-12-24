import { describe, expect, it } from 'vitest';
import { OrderStore } from '../src/orderStore.js';
import { FakePgPool, FakeRedis, sampleOrderReq } from './fakes.js';

describe('OrderStore', () => {
  it('creates and fetches an order', async () => {
    const pool = new FakePgPool() as any;
    const redis = new FakeRedis() as any;
    const store = new OrderStore(pool, redis);

    await store.create('o1', sampleOrderReq());
    const got = await store.get('o1');
    expect(got?.id).toBe('o1');
    expect(got?.status).toBe('pending');
  });

  it('updates status and persists txHash', async () => {
    const pool = new FakePgPool() as any;
    const redis = new FakeRedis() as any;
    const store = new OrderStore(pool, redis);

    await store.create('o1', sampleOrderReq());
    await store.updateStatus('o1', 'confirmed', { txHash: '0xabc', executedPrice: 1.23, chosenDex: 'raydium' });

    const got = await store.get('o1');
    expect(got?.status).toBe('confirmed');
    expect(got?.tx_hash).toBe('0xabc');
    expect(redis.getHash('active:order:o1').status).toBe('confirmed');
  });
});
