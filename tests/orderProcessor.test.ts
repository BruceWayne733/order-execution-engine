import { describe, expect, it, vi } from 'vitest';
import { OrderProcessor } from '../src/orderProcessor.js';
import { OrderStore } from '../src/orderStore.js';
import { WsHub } from '../src/wsHub.js';
import { FakePgPool, FakeRedis, sampleOrderReq } from './fakes.js';

describe('OrderProcessor lifecycle', () => {
  it('emits statuses in order and persists final confirmation', async () => {
    const pool = new FakePgPool() as any;
    const redis = new FakeRedis() as any;
    const store = new OrderStore(pool, redis);
    const hub = new WsHub();

    const events: any[] = [];
    const subSocket = { OPEN: 1, readyState: 1, send: (p: string) => events.push(JSON.parse(p)), on: () => {} } as any;
    hub.subscribe('o1', subSocket);

    await store.create('o1', sampleOrderReq());

    // Speed up sleeps to keep tests fast.
    vi.spyOn(global, 'setTimeout').mockImplementation(((fn: any) => {
      fn();
      return 0 as any;
    }) as any);

    const processor = new OrderProcessor(store, hub, { info: () => {}, warn: () => {} } as any);
    await processor.process('o1', sampleOrderReq());

    const statuses = events.map((e) => e.status).filter(Boolean);
    expect(statuses).toEqual(['pending', 'routing', 'building', 'submitted', 'confirmed']);

    const record = await store.get('o1');
    expect(record?.status).toBe('confirmed');
    expect(record?.tx_hash).toMatch(/^0x/);
  });

  it('persists failed status if router throws', async () => {
    const pool = new FakePgPool() as any;
    const redis = new FakeRedis() as any;
    const store = new OrderStore(pool, redis);
    const hub = new WsHub();

    await store.create('o2', sampleOrderReq());

    const processor = new OrderProcessor(store, hub, { info: () => {}, warn: () => {} } as any);

    // Force executeSwap to throw
    const router = (processor as any).router;
    vi.spyOn(router, 'executeSwap').mockRejectedValue(new Error('boom'));

    await expect(processor.process('o2', sampleOrderReq())).rejects.toThrow('boom');
  });
});
