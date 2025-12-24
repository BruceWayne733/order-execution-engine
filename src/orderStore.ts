import type pg from 'pg';
import type Redis from 'ioredis';
import type { DexVenue, ExecuteOrderRequest, OrderStatus, OrderRecord } from './types.js';

export class OrderStore {
  constructor(
    private readonly pool: pg.Pool,
    private readonly redis: Redis
  ) {}

  async create(orderId: string, req: ExecuteOrderRequest): Promise<void> {
    await this.pool.query(
      `INSERT INTO orders (id, type, token_in, token_out, amount_in, slippage_bps, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7)` ,
      [orderId, req.type, req.tokenIn, req.tokenOut, String(req.amountIn), req.slippageBps, 'pending']
    );
    await this.redis.hset(`active:order:${orderId}`, {
      status: 'pending',
      type: req.type,
      tokenIn: req.tokenIn,
      tokenOut: req.tokenOut,
      amountIn: String(req.amountIn),
      slippageBps: String(req.slippageBps)
    });
    await this.redis.expire(`active:order:${orderId}`, 60 * 60);
  }

  async updateStatus(orderId: string, status: OrderStatus, patch?: {
    chosenDex?: DexVenue | null;
    quoteRaydium?: number | null;
    quoteMeteora?: number | null;
    executedPrice?: number | null;
    txHash?: string | null;
    error?: string | null;
  }): Promise<void> {
    const p = patch ?? {};
    await this.pool.query(
      `UPDATE orders SET
        status=$2,
        chosen_dex=COALESCE($3, chosen_dex),
        quote_raydium=COALESCE($4, quote_raydium),
        quote_meteora=COALESCE($5, quote_meteora),
        executed_price=COALESCE($6, executed_price),
        tx_hash=COALESCE($7, tx_hash),
        error=COALESCE($8, error),
        updated_at=now()
      WHERE id=$1`,
      [
        orderId,
        status,
        p.chosenDex ?? null,
        p.quoteRaydium != null ? String(p.quoteRaydium) : null,
        p.quoteMeteora != null ? String(p.quoteMeteora) : null,
        p.executedPrice != null ? String(p.executedPrice) : null,
        p.txHash ?? null,
        p.error ?? null
      ]
    );
    await this.redis.hset(`active:order:${orderId}`, {
      status,
      ...(p.chosenDex !== undefined ? { chosenDex: p.chosenDex ?? '' } : {}),
      ...(p.txHash !== undefined ? { txHash: p.txHash ?? '' } : {}),
      ...(p.error !== undefined ? { error: p.error ?? '' } : {})
    });
  }

  async get(orderId: string): Promise<OrderRecord | null> {
    const res = await this.pool.query<OrderRecord>(`SELECT * FROM orders WHERE id=$1`, [orderId]);
    return res.rows[0] ?? null;
  }
}
