import { describe, expect, it, vi, afterEach } from 'vitest';
import { MockDexRouter } from '../src/dex/mockDexRouter.js';
import { sampleOrderReq } from './fakes.js';

describe('MockDexRouter routing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('chooses venue with better effective price (after fee)', async () => {
    // Force deterministic random sequence.
    const rnd = vi.spyOn(Math, 'random');
    // These values influence both quotes and liquidity. Enough to create deterministic ordering.
    rnd.mockReturnValueOnce(0.0) // raydium price low end
      .mockReturnValueOnce(0.0) // raydium liquidity
      .mockReturnValueOnce(1.0) // meteora price high end
      .mockReturnValueOnce(0.0); // meteora liquidity

    const router = new MockDexRouter();
    const res = await router.getBestRoute(sampleOrderReq());
    expect(res.chosen).toBe('meteora');
    expect(res.reason).toMatch(/best effective price/);
  });

  it('uses liquidityScore as tie-breaker when prices very close', async () => {
    const router = new MockDexRouter();

    // Patch getQuote to force close prices but different liquidity.
    const spy = vi.spyOn(router as any, 'getQuote');
    spy.mockImplementation(async (venue: any) => {
      if (venue === 'raydium') return { venue, price: 1.0, feeBps: 20, liquidityScore: 0.9 };
      return { venue, price: 1.0000005, feeBps: 20, liquidityScore: 0.1 };
    });

    const res = await router.getBestRoute(sampleOrderReq());
    // Prices are almost equal; liquidity prefers raydium.
    expect(res.chosen).toBe('raydium');
    expect(res.reason).toMatch(/liquidityScore/);
  });

  it('executeSwap returns txHash and executedPrice <= quote price', async () => {
    const router = new MockDexRouter();
    const quote = { venue: 'raydium' as const, price: 1.23, feeBps: 30, liquidityScore: 1 };
    const res = await router.executeSwap('raydium', sampleOrderReq({ slippageBps: 100 }), quote);
    expect(res.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(res.executedPrice).toBeLessThanOrEqual(quote.price);
  });
});
