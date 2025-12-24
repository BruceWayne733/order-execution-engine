Order Execution Engine (Mock DEX Routing)

NOTE: Rename this file to README.md if your submission requires markdown; this repo intentionally avoids creating .md unless requested.

Why market orders?
- Market orders have the simplest lifecycle (route -> swap immediately) which best demonstrates queueing, routing, retries, and WebSocket status streaming.

Extending to limit/sniper:
- Limit orders can reuse the same router+executor but add a price-watch step before enqueueing execution; sniper orders add a trigger step (e.g., pool creation/migration detection) before calling the same execution pipeline.

Requirements implemented
- POST /api/orders/execute -> returns { orderId, wsUrl }
- GET  /api/orders/execute?orderId=... upgrades to WebSocket for live status
- BullMQ queue with concurrency=10, exponential backoff, <=3 attempts
- Mock router compares Raydium vs Meteora effective price and logs rationale
- Postgres persistence of order history; Redis active order cache

Run locally
1) docker compose up -d
2) copy .env.example -> .env
3) npm i
4) npm run dev

Example
POST http://localhost:3000/api/orders/execute
{
  "type": "market",
  "tokenIn": "So11111111111111111111111111111111111111112",
  "tokenOut": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "amountIn": 1000000,
  "slippageBps": 100
}

Then connect WS: ws://localhost:3000/api/orders/execute?orderId=<orderId>

Deliverables you still need to fill manually
- Public deploy URL
- YouTube demo link
- Postman collection (see postman_collection.json)
