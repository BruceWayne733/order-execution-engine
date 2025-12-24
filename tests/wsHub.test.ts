import { describe, expect, it } from 'vitest';
import { WsHub } from '../src/wsHub.js';
import { FakeSocket } from './fakes.js';

describe('WsHub', () => {
  it('publishes messages to subscribed sockets', () => {
    const hub = new WsHub();
    const s1 = new FakeSocket() as any;
    const s2 = new FakeSocket() as any;

    hub.subscribe('o1', s1);
    hub.subscribe('o1', s2);

    hub.publish('o1', { orderId: 'o1', status: 'pending', ts: 1 });

    expect(s1.sent.length).toBe(1);
    expect(s2.sent.length).toBe(1);
  });

  it('removes socket on close', () => {
    const hub = new WsHub();
    const s1 = new FakeSocket() as any;

    hub.subscribe('o1', s1);
    s1.close();

    hub.publish('o1', { orderId: 'o1', status: 'pending', ts: 1 });
    expect(s1.sent.length).toBe(0);
  });
});
