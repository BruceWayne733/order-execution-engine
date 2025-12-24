/*
  Demo helper: submit multiple orders concurrently and print orderIds + WS URLs.

  Usage:
    npm run demo:submit
    npm run demo:submit -- --count 5 --baseUrl http://localhost:3000

  Notes:
    - Uses Node's built-in fetch (Node 18+).
    - Intended for quick demo scripting (Postman WS connections).
*/

type Args = {
  baseUrl: string;
  count: number;
  amountStart: number;
  slippageBps: number;
};

function parseArgs(argv: string[]): Args {
  const args: Args = {
    baseUrl: 'http://localhost:3000',
    count: 5,
    amountStart: 1,
    slippageBps: 50
  };

  for (let i = 0; i < argv.length; i++) {
    const cur = argv[i];
    const next = argv[i + 1];

    if (cur === '--baseUrl' && next) {
      args.baseUrl = next;
      i++;
      continue;
    }
    if (cur === '--count' && next) {
      args.count = Number(next);
      i++;
      continue;
    }
    if (cur === '--amountStart' && next) {
      args.amountStart = Number(next);
      i++;
      continue;
    }
    if (cur === '--slippageBps' && next) {
      args.slippageBps = Number(next);
      i++;
      continue;
    }
  }

  if (!Number.isFinite(args.count) || args.count < 1 || args.count > 20) {
    throw new Error(`--count must be between 1 and 20; got ${args.count}`);
  }
  if (!Number.isFinite(args.amountStart) || args.amountStart <= 0) {
    throw new Error(`--amountStart must be > 0; got ${args.amountStart}`);
  }
  if (!Number.isFinite(args.slippageBps) || args.slippageBps <= 0) {
    throw new Error(`--slippageBps must be > 0; got ${args.slippageBps}`);
  }

  return args;
}

async function submitOne(baseUrl: string, payload: unknown) {
  const res = await fetch(`${baseUrl}/api/orders/execute`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const text = await res.text();

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}: ${text}`);
  }

  return JSON.parse(text) as { orderId: string; wsUrl: string };
}

function toWsAbsolute(baseUrl: string, wsUrlPath: string): string {
  // baseUrl: http://localhost:3000
  const u = new URL(baseUrl);
  const wsProto = u.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${u.host}${wsUrlPath}`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const orders = Array.from({ length: args.count }, (_, idx) => {
    const amountIn = args.amountStart + idx;
    return {
      type: 'market',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn,
      slippageBps: args.slippageBps
    };
  });

  const startedAt = Date.now();

  const results = await Promise.all(
    orders.map(async (payload, i) => {
      const r = await submitOne(args.baseUrl, payload);
      return { idx: i + 1, payload, ...r };
    })
  );

  const elapsedMs = Date.now() - startedAt;

  // Output: human-friendly + copy/paste block for Postman.
  // Keep it deterministic and concise for screen recording.
  console.log(`Submitted ${results.length} orders in ${elapsedMs}ms`);
  console.log('');
  console.log('Order IDs:');
  for (const r of results) {
    console.log(`  ${r.idx}. ${r.orderId}`);
  }
  console.log('');
  console.log('WebSocket URLs (copy/paste into Postman):');
  for (const r of results) {
    console.log(`  ${r.idx}. ${toWsAbsolute(args.baseUrl, r.wsUrl)}`);
  }

  console.log('');
  console.log('Raw response JSON:');
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
