import type { ExecuteOrderRequest, WsEvent } from './types.js';
import { nowMs, sleep } from './utils.js';
import { MockDexRouter } from './dex/mockDexRouter.js';
import type { OrderStore } from './orderStore.js';
import type { WsHub } from './wsHub.js';

type LoggerLike = {
  info: (obj: any, msg?: string) => void;
  warn: (obj: any, msg?: string) => void;
};

const WSOL_MINT = 'So11111111111111111111111111111111111111112';

function normalizeSolMint(mint: string): { mint: string; wrapped: boolean } {
  // In this mock engine, we accept "SOL" as an alias and route/execute against wSOL.
  if (mint === 'SOL') return { mint: WSOL_MINT, wrapped: true };
  return { mint, wrapped: false };
}

export class OrderProcessor {
  private readonly router = new MockDexRouter();

  constructor(
    private readonly store: OrderStore,
    private readonly hub: WsHub,
    private readonly logger: LoggerLike = console as any
  ) {}

  private emit(evt: WsEvent): void {
    this.hub.publish(evt.orderId, evt);
  }

  async process(orderId: string, req: ExecuteOrderRequest): Promise<void> {
    // pending already emitted by API; ensure status stored.
    await this.store.updateStatus(orderId, 'pending');

    this.emit({ orderId, status: 'pending', ts: nowMs() });
    await sleep(10);

    await this.store.updateStatus(orderId, 'routing');
    this.emit({ orderId, status: 'routing', ts: nowMs() });

    const normIn = normalizeSolMint(req.tokenIn);
    const normOut = normalizeSolMint(req.tokenOut);
    const normalizedReq: ExecuteOrderRequest = {
      ...req,
      tokenIn: normIn.mint,
      tokenOut: normOut.mint
    };

    if (normIn.wrapped || normOut.wrapped) {
      this.logger.info({ orderId, tokenIn: req.tokenIn, tokenOut: req.tokenOut }, 'wrapping native SOL to wSOL for routing/execution');
    }

    const route = await this.router.getBestRoute(normalizedReq);

    await this.store.updateStatus(orderId, 'building', {
      chosenDex: route.chosen,
      quoteRaydium: route.raydium.price,
      quoteMeteora: route.meteora.price
    });

    this.emit({
      orderId,
      status: 'building',
      ts: nowMs(),
      chosenDex: route.chosen,
      raydiumPrice: route.raydium.price,
      meteoraPrice: route.meteora.price,
      reason: route.reason
    });

    this.logger.info(
      {
        orderId,
        chosenDex: route.chosen,
        raydium: { price: route.raydium.price, feeBps: route.raydium.feeBps, liq: route.raydium.liquidityScore },
        meteora: { price: route.meteora.price, feeBps: route.meteora.feeBps, liq: route.meteora.liquidityScore },
        reason: route.reason
      },
      'routing decision'
    );

    // Simulate tx build delay
    await sleep(400);

    await this.store.updateStatus(orderId, 'submitted', { chosenDex: route.chosen });
    this.emit({ orderId, status: 'submitted', ts: nowMs(), chosenDex: route.chosen });

    const chosenQuote = route.chosen === 'raydium' ? route.raydium : route.meteora;
    const swap = await this.router.executeSwap(route.chosen, normalizedReq, chosenQuote);

    await this.store.updateStatus(orderId, 'confirmed', {
      chosenDex: route.chosen,
      executedPrice: swap.executedPrice,
      txHash: swap.txHash
    });

    this.emit({
      orderId,
      status: 'confirmed',
      ts: nowMs(),
      chosenDex: route.chosen,
      txHash: swap.txHash,
      executedPrice: swap.executedPrice
    });
  }
}
