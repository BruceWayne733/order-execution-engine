import pg from 'pg';
import type { Env } from './config.js';

export function createPgPool(env: Env): pg.Pool {
  return new pg.Pool({ connectionString: env.DATABASE_URL });
}

export async function migrate(pool: pg.Pool): Promise<void> {
  // Simple SQL migration (no migration framework) to keep the repo lightweight.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      token_in TEXT NOT NULL,
      token_out TEXT NOT NULL,
      amount_in TEXT NOT NULL,
      slippage_bps INT NOT NULL,
      status TEXT NOT NULL,
      chosen_dex TEXT NULL,
      quote_raydium TEXT NULL,
      quote_meteora TEXT NULL,
      executed_price TEXT NULL,
      tx_hash TEXT NULL,
      error TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at DESC);
  `);
}
