export type OrderType = 'market';
export type DexVenue = 'raydium' | 'meteora';

export type OrderStatus =
  | 'pending'
  | 'routing'
  | 'building'
  | 'submitted'
  | 'confirmed'
  | 'failed';

export interface ExecuteOrderRequest {
  type: OrderType;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  slippageBps: number; // e.g. 100 = 1%
}

export interface OrderRecord {
  id: string;
  type: OrderType;
  token_in: string;
  token_out: string;
  amount_in: string;
  slippage_bps: number;
  status: OrderStatus;
  chosen_dex: DexVenue | null;
  quote_raydium: string | null;
  quote_meteora: string | null;
  executed_price: string | null;
  tx_hash: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export interface WsEventBase {
  orderId: string;
  status: OrderStatus;
  ts: number;
}

export type WsEvent =
  | (WsEventBase & { status: 'pending' })
  | (WsEventBase & { status: 'routing' })
  | (WsEventBase & {
      status: 'building';
      chosenDex: DexVenue;
      raydiumPrice: number;
      meteoraPrice: number;
      reason: string;
    })
  | (WsEventBase & { status: 'submitted'; chosenDex: DexVenue })
  | (WsEventBase & {
      status: 'confirmed';
      chosenDex: DexVenue;
      txHash: string;
      executedPrice: number;
    })
  | (WsEventBase & { status: 'failed'; error: string });
