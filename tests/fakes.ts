import { EventEmitter } from 'node:events';
import type { ExecuteOrderRequest, OrderRecord, OrderStatus } from '../src/types.js';

export class FakeRedis {
  private store = new Map<string, Map<string, string>>();
  async hset(key: string, obj: Record<string, string>): Promise<void> {
    const cur = this.store.get(key) ?? new Map<string, string>();
    for (const [k, v] of Object.entries(obj)) cur.set(k, v);
    this.store.set(key, cur);
  }
  async expire(_key: string, _seconds: number): Promise<void> {
    // noop
  }
  getHash(key: string): Record<string, string> {
    const cur = this.store.get(key) ?? new Map();
    return Object.fromEntries(cur.entries());
  }
}

type QueryResult<T> = { rows: T[] };

export class FakePgPool {
  public orders = new Map<string, OrderRecord>();

  async query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>> {
    if (sql.includes('INSERT INTO orders')) {
      const [id, type, token_in, token_out, amount_in, slippage_bps, status] = params as any[];
      const now = new Date().toISOString();
      this.orders.set(id, {
        id,
        type,
        token_in,
        token_out,
        amount_in,
        slippage_bps,
        status,
        chosen_dex: null,
        quote_raydium: null,
        quote_meteora: null,
        executed_price: null,
        tx_hash: null,
        error: null,
        created_at: now,
        updated_at: now
      } as any);
      return { rows: [] as any };
    }

    if (sql.startsWith('UPDATE orders SET')) {
      const [id, status, chosen_dex, quote_raydium, quote_meteora, executed_price, tx_hash, error] = params as any[];
      const cur = this.orders.get(id);
      if (!cur) return { rows: [] as any };
      const updated: OrderRecord = {
        ...cur,
        status: status as OrderStatus,
        chosen_dex: chosen_dex ?? cur.chosen_dex,
        quote_raydium: quote_raydium ?? cur.quote_raydium,
        quote_meteora: quote_meteora ?? cur.quote_meteora,
        executed_price: executed_price ?? cur.executed_price,
        tx_hash: tx_hash ?? cur.tx_hash,
        error: error ?? cur.error,
        updated_at: new Date().toISOString()
      };
      this.orders.set(id, updated);
      return { rows: [] as any };
    }

    if (sql.startsWith('SELECT * FROM orders')) {
      const [id] = params as any[];
      const row = this.orders.get(id);
      return { rows: (row ? [row] : []) as any };
    }

    return { rows: [] as any };
  }
}

export class FakeSocket extends EventEmitter {
  public OPEN = 1;
  public readyState = this.OPEN;
  public sent: string[] = [];
  send(payload: string) {
    this.sent.push(payload);
  }
  close() {
    this.readyState = 3;
    this.emit('close');
  }
}

export function sampleOrderReq(overrides: Partial<ExecuteOrderRequest> = {}): ExecuteOrderRequest {
  return {
    type: 'market',
    tokenIn: 'So111',
    tokenOut: 'USDC',
    amountIn: 1000,
    slippageBps: 100,
    ...overrides
  };
}
