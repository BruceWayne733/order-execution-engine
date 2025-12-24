import { describe, expect, it } from 'vitest';
import { registerOrderRoutes } from '../src/routes/orders.js';
import { WsHub } from '../src/wsHub.js';

// This test validates that the WS handler closes when orderId is missing.
// We call the handler directly (no real websocket server needed).

describe('WS handler validation', () => {
  it('closes connection if orderId is missing', async () => {
    const app: any = {
      post: () => {},
      get: (...args: any[]) => {
        // Called as:
        // 1) get(url, { websocket: true }, handler)
        // 2) get(url, handler)
        const [_url, maybeOpts, maybeHandler] = args;
        if (maybeOpts && typeof maybeOpts === 'object' && maybeOpts.websocket === true) {
          app._wsHandler = maybeHandler;
        }
      },
      wsHub: new WsHub(),
      orderStore: { get: async () => null },
      orderQueue: { add: async () => {} }
    };

    await registerOrderRoutes(app);

    let closedWith: any = null;
    const socket: any = {
      close: (code: number, reason: string) => {
        closedWith = { code, reason };
      },
      send: () => {}
    };

    await app._wsHandler(socket, { query: {} });
    expect(closedWith.code).toBe(1008);
  });
});
