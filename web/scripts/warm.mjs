// After a deploy: asks the live site for every stock's hourly candles, a few
// seconds apart, so they land in the host's shared cache (lib/market.ts) before
// a crawler asks for a share card. GeckoTerminal turns away bursts, and a card
// drawn without the candles shows the price instead of the move since the call.
//
//   pnpm warm                     (app.popching.com)
//   pnpm warm https://other.host
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] || "https://app.popching.com";
const stocks = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/lib/stocks.json"), "utf8"));
for (const { ticker } of stocks) {
  const res = await fetch(`${base}/api/candles?ticker=${ticker}&warm=${Date.now()}`).catch(() => null);
  const body = res?.ok ? await res.json().catch(() => ({})) : {};
  console.log(ticker.padEnd(6), body.candles?.length ? `${body.candles.length} hours` : "none yet");
  await new Promise((r) => setTimeout(r, 2000));
}
