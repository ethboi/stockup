// Read-only checks of the site once it runs on Base mainnet. Sends nothing and
// needs no wallet: it asks the site's own API what a visitor's browser would.
//
//   node scripts/check-base.mjs                       https://app.popching.com
//   node scripts/check-base.mjs http://localhost:3042
//
// Checks: the feed lists stocks with live prices; the contract in
// src/chain/base.json is the one on Base and lists them; a sell is priced
// through KyberSwap; a visitor from the US cannot buy; card metadata answers
// for any call there is.
import { readFileSync } from "node:fs";
import { createPublicClient, http, parseAbi } from "viem";
import { base } from "viem/chains";

const APP = process.argv[2] || "https://app.popching.com";
const deployed = JSON.parse(readFileSync(new URL("../src/chain/base.json", import.meta.url), "utf8"));
const client = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC || "https://base-rpc.publicnode.com") });
const abi = parseAbi([
  "function callCount() view returns (uint256)",
  "function floor(address) view returns (uint256)",
  "function router() view returns (address)",
  "function stockUp() view returns (address)",
]);
const KYBER = "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5";

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};
const get = (path, headers = {}) => fetch(APP + path, { headers }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }));

check("base.json has the contracts", !!deployed.stockUp && !!deployed.cards);
if (!deployed.stockUp) process.exit(1);

const code = await client.getCode({ address: deployed.stockUp });
check("StockUp is on Base", !!code && code !== "0x", deployed.stockUp);
check("StockUp routes through KyberSwap", (await client.readContract({ address: deployed.stockUp, abi, functionName: "router" })).toLowerCase() === KYBER.toLowerCase());
check(
  "PopChingCards points at StockUp",
  (await client.readContract({ address: deployed.cards, abi, functionName: "stockUp" })).toLowerCase() === deployed.stockUp.toLowerCase(),
);

const feed = await get("/api/feed", { "x-vercel-ip-country": "DE" });
const stocks = feed.body?.stocks ?? [];
check("Feed answers with stocks", feed.status === 200 && stocks.length > 0, `${stocks.length} stocks, ${feed.body?.calls?.length ?? 0} calls`);
check("Every stock has a price", stocks.every((s) => s.price > 0));
check("A visitor outside the US may buy", feed.body?.canBuy === true);

const registry = JSON.parse(readFileSync(new URL("../src/lib/stocks.json", import.meta.url), "utf8"));
const unlisted = [];
for (const s of stocks) {
  const address = registry.find((r) => r.ticker === s.ticker)?.address;
  const listed = address ? await client.readContract({ address: deployed.stockUp, abi, functionName: "floor", args: [address] }) : 0n;
  if (listed === 0n) unlisted.push(s.ticker);
}
check("Every stock in the feed is listed on the contract", unlisted.length === 0, unlisted.join(", "));

const us = await get("/api/feed", { "x-vercel-ip-country": "US" });
check("A visitor from the US may not buy", us.body?.canBuy === false);
const usQuote = await get("/api/quote?side=buy&ticker=NVDA&usd=5&buyer=0x000000000000000000000000000000000000dEaD", { "x-vercel-ip-country": "US" });
check("A US buy quote is refused", usQuote.status === 451);

const sell = await get("/api/quote?side=sell&ticker=NVDA&shares=0.01&seller=0x000000000000000000000000000000000000dEaD");
check(
  "A sell is priced through KyberSwap",
  sell.status === 200 && sell.body?.router?.toLowerCase() === KYBER.toLowerCase() && BigInt(sell.body.estUsdcOut) > 0n,
  sell.body?.estUsdcOut ? `0.01 NVDA = $${(Number(sell.body.estUsdcOut) / 1e6).toFixed(2)}` : sell.body?.error,
);

const buy = await get("/api/quote?side=buy&ticker=NVDA&usd=5&buyer=0x000000000000000000000000000000000000dEaD", { "x-vercel-ip-country": "DE" });
check("A $5 buy is priced", buy.status === 200 && BigInt(buy.body?.estStockOut ?? 0) > 0n, buy.body?.error ?? "");

const count = await client.readContract({ address: deployed.stockUp, abi, functionName: "callCount" });
if (count > 0n) {
  const card = await get(`/api/cards/${count}`);
  check("The newest call's card has metadata", card.status === 200 && !!card.body?.image, `call ${count}`);
} else {
  console.log("skip  No calls yet, so no card to check");
}

console.log(failed ? `${failed} failed` : "All passed");
process.exit(failed ? 1 : 0);
