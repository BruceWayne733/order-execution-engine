import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { WebSocket } from 'ws';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import type { ExecuteOrderRequest } from '../types.js';

const executeSchema = z.object({
  type: z.literal('market'),
  tokenIn: z.string().min(1),
  tokenOut: z.string().min(1),
  amountIn: z.number().positive(),
  slippageBps: z.number().int().min(0).max(2000).default(100)
});

export async function registerOrderRoutes(app: FastifyInstance): Promise<void> {
  // Same URL path supports both protocols:
  // - POST for order submission (HTTP)
  // - GET with WebSocket upgrade for streaming status.

  app.post('/api/orders/execute', async (req: FastifyRequest, reply: FastifyReply) => {
    const parsed = executeSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    const orderId = uuidv4();
    const orderReq: ExecuteOrderRequest = parsed.data;

    await app.orderStore.create(orderId, orderReq);
    await app.orderQueue.add('execute', { orderId, request: orderReq }, { jobId: orderId });

    return reply.status(202).send({ orderId, wsUrl: `/api/orders/execute?orderId=${orderId}` });
  });

  app.get(
    '/api/orders/execute',
    { websocket: true },
    async (socket: WebSocket, req: FastifyRequest) => {
      const q = (req.query ?? {}) as Record<string, any>;
      const orderId = typeof q.orderId === 'string' ? q.orderId : '';
      if (!orderId) {
        socket.close(1008, 'orderId query param required');
        return;
      }

      app.wsHub.subscribe(orderId, socket);
      socket.send(JSON.stringify({ type: 'subscribed', orderId }));

      const record = await app.orderStore.get(orderId);
      if (record) {
        socket.send(
          JSON.stringify({
            type: 'snapshot',
            orderId,
            status: record.status,
            chosenDex: record.chosen_dex,
            txHash: record.tx_hash,
            executedPrice: record.executed_price
          })
        );
      }
    }
  );

  app.get('/api/orders/:orderId', async (req: FastifyRequest, reply: FastifyReply) => {
    const params = req.params as { orderId: string };
    const record = await app.orderStore.get(params.orderId);
    if (!record) return reply.status(404).send({ error: 'not found' });
    return reply.send(record);
  });
}
