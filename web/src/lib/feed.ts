import "server-only";
import { createPublicClient, fallback, formatUnits, http } from "viem";
import { base } from "viem/chains";
import { stockUpAbi } from "@/chain/abi";
import { chain, IS_PRETEND, RPC_URLS, STOCKUP, STOCK_DECIMALS, tickerOf, tokenOf } from "./chain";
import { getQuotes } from "./market";
import { MIN_POOL_USD, STOCKS } from "./stocks";
import type { Band, CallView, Feed, StockView } from "./types";

export const publicClient = createPublicClient({ chain, transport: fallback(RPC_URLS.map((url) => http(url))) });

const PAGE = 200n;
const NO_VIDEO = `0x${"0".repeat(64)}`;

// Share multipliers always come from the real tokens on Base, because the
// prices do too, even when the site itself runs against the local chain.
const baseClient = createPublicClient({
  chain: base,
  transport: http(process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org"),
});

const multiplierAbi = [
  { name: "uiMultiplier", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const MULTIPLIER_TTL = 10 * 60_000;
const mg = globalThis as unknown as { __stockupMultipliers?: { at: number; value: Map<string, number> } };

async function getMultipliers(): Promise<Map<string, number>> {
  const hit = mg.__stockupMultipliers;
  if (hit && Date.now() - hit.at < MULTIPLIER_TTL) return hit.value;
  try {
    const results = await baseClient.multicall({
      contracts: STOCKS.map((s) => ({ address: s.address, abi: multiplierAbi, functionName: "uiMultiplier" as const })),
      allowFailure: true,
    });
    const value = new Map(
      STOCKS.map((s, i) => {
        const r = results[i];
        return [s.ticker, r.status === "success" ? Number(formatUnits(r.result, 18)) : 1];
      }),
    );
    mg.__stockupMultipliers = { at: Date.now(), value };
    return value;
  } catch {
    return hit?.value ?? new Map();
  }
}

function bandOf(dollars: number): Band {
  if (dollars >= 10_000) return 10000;
  if (dollars >= 1_000) return 1000;
  if (dollars >= 100) return 100;
  if (dollars >= 10) return 10;
  return 0;
}

/** Every listed stock with its live price and chart. */
export async function getStocks(): Promise<StockView[]> {
  const [quotes, multipliers] = await Promise.all([getQuotes(), getMultipliers()]);
  const listed = STOCKS.filter((s) => (quotes.get(s.ticker)?.pool ?? 0) >= MIN_POOL_USD && tokenOf(s.ticker));

  return listed.map((s) => {
    const q = quotes.get(s.ticker)!;
    return {
      ticker: s.ticker,
      name: s.name,
      ja: s.ja,
      token: tokenOf(s.ticker)!,
      price: q.price,
      change: q.change,
      pool: q.pool,
      volume: q.volume,
      multiplier: multipliers.get(s.ticker) || 1,
    };
  });
}

/** Every call on the contract, newest first, joined with live prices. */
export async function getCalls(stocks: StockView[]): Promise<CallView[]> {
  if (!STOCKUP) return [];
  const byTicker = new Map(stocks.map((s) => [s.ticker, s]));
  const count = await publicClient.readContract({ address: STOCKUP, abi: stockUpAbi, functionName: "callCount" });

  const views: CallView[] = [];
  for (let from = 1n; from <= count; from += PAGE) {
    const [calls, open, holds] = await publicClient.readContract({
      address: STOCKUP,
      abi: stockUpAbi,
      functionName: "page",
      args: [from, PAGE],
    });

    calls.forEach((c, i) => {
      const ticker = tickerOf(c.stock);
      const stock = ticker ? byTicker.get(ticker) : undefined;
      if (!ticker || !stock) return; // delisted, or its pool is too small today
      const held = Number(formatUnits(holds[i], STOCK_DECIMALS));
      views.push({
        id: Number(from) + i,
        creator: c.creator,
        ticker,
        postedAt: Number(c.postedAt),
        closedAt: Number(c.closedAt),
        video: c.video === NO_VIDEO ? null : `/api/video/${c.video}`,
        line: c.line,
        buyers: c.buyers,
        creatorBuyers: 0,
        open: open[i],
        band: bandOf(held * stock.price),
      });
    });
  }

  const creators = [...new Set(views.map((v) => v.creator))];
  const totals = await Promise.all(
    creators.map((creator) =>
      publicClient.readContract({ address: STOCKUP, abi: stockUpAbi, functionName: "buyersOf", args: [creator] }),
    ),
  );
  const totalOf = new Map(creators.map((c, i) => [c, totals[i]]));
  for (const v of views) v.creatorBuyers = totalOf.get(v.creator) ?? 0;

  return views.sort((a, b) => b.id - a.id);
}

/**
 * Countries whose visitors may watch but not buy or post. Real stock tokens
 * are not sold in the US, so on Base it is blocked unless told otherwise. On
 * the test chains nothing real is sold, so nobody is.
 */
const BLOCKED = new Set(
  (process.env.BLOCKED_COUNTRIES ?? (IS_PRETEND ? "" : "US"))
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean),
);

export function mayBuy(headers: Headers): boolean {
  const country = (headers.get("x-vercel-ip-country") ?? process.env.DEV_COUNTRY ?? "").toUpperCase();
  return !BLOCKED.has(country);
}

export async function getFeed(headers: Headers): Promise<Feed> {
  const stocks = await getStocks();
  const calls = await getCalls(stocks);
  return { stocks, calls, canBuy: mayBuy(headers), at: Date.now() };
}
