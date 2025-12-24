import { sleep } from '../utils.js';
import type { DexVenue, ExecuteOrderRequest } from '../types.js';

export interface DexQuote {
  venue: DexVenue;
  price: number; // tokenOut per tokenIn (simplified)
  feeBps: number;
  liquidityScore: number; // higher = better
}

export interface SwapResult {
  txHash: string;
  executedPrice: number;
}

function basePrice(tokenIn: string, tokenOut: string): number {
  // Deterministic pseudo-base so tests can control via stubbing Math.random if needed.
  // This is *not* real price discovery.
  const seed = `${tokenIn}->${tokenOut}`;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return 0.5 + (h % 1500) / 1000; // 0.5 .. 1.999
}

function mockTxHash(): string {
  const alphabet = 'abcdef0123456789';
  let out = '0x';
  for (let i = 0; i < 64; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export class MockDexRouter {
  async getQuote(venue: DexVenue, tokenIn: string, tokenOut: string, amountIn: number): Promise<DexQuote> {
    await sleep(200);
    const bp = basePrice(tokenIn, tokenOut);

    // Simulate slight price differences and fee differences.
    const price =
      venue === 'raydium'
        ? bp * (0.98 + Math.random() * 0.04) // +/- ~2%
        : bp * (0.97 + Math.random() * 0.05); // +/- ~2.5%

    const feeBps = venue === 'raydium' ? 30 : 20;
    const liquidityScore = venue === 'raydium' ? 0.8 + Math.random() * 0.4 : 0.7 + Math.random() * 0.5;

    // Minor impact by size
    const sizePenalty = Math.min(0.02, amountIn / 1_000_000);

    return {
      venue,
      price: price * (1 - sizePenalty),
      feeBps,
      liquidityScore
    };
  }

  async getBestRoute(order: ExecuteOrderRequest): Promise<{
    chosen: DexVenue;
    raydium: DexQuote;
    meteora: DexQuote;
    reason: string;
  }> {
    const [raydium, meteora] = await Promise.all([
      this.getQuote('raydium', order.tokenIn, order.tokenOut, order.amountIn),
      this.getQuote('meteora', order.tokenIn, order.tokenOut, order.amountIn)
    ]);

    // Better execution means higher effective price after fees.
    const effective = (q: DexQuote) => q.price * (1 - q.feeBps / 10_000);

    const er = effective(raydium);
    const em = effective(meteora);

    let chosen: DexVenue;
    let reason: string;

    if (Math.abs(er - em) / Math.max(er, em) < 0.001) {
      // If prices are within 0.1%, use liquidity as tiebreaker.
      chosen = raydium.liquidityScore >= meteora.liquidityScore ? 'raydium' : 'meteora';
      reason = `prices within 0.1%; chose higher liquidityScore (${raydium.liquidityScore.toFixed(2)} vs ${meteora.liquidityScore.toFixed(2)})`;
    } else {
      chosen = er >= em ? 'raydium' : 'meteora';
      reason = `best effective price: raydium=${er.toFixed(6)} meteora=${em.toFixed(6)}`;
    }

    return { chosen, raydium, meteora, reason };
  }

  async executeSwap(venue: DexVenue, order: ExecuteOrderRequest, quote: DexQuote): Promise<SwapResult> {
    // simulate building + execution: 2-3 seconds
    await sleep(2000 + Math.random() * 1000);

    // simulate slippage against quote: up to 80% of slippage tolerance
    const maxSlip = (order.slippageBps / 10_000) * 0.8;
    const slip = Math.random() * maxSlip;
    const executedPrice = quote.price * (1 - slip);

    // Slippage protection: must not exceed tolerance.
    if (slip > order.slippageBps / 10_000) {
      throw new Error('Slippage tolerance exceeded');
    }

    return { txHash: mockTxHash(), executedPrice };
  }
}
