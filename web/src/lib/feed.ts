import "server-only";
import { createPublicClient, fallback, formatUnits, http } from "viem";
import { base } from "viem/chains";
import { stockUpAbi } from "@/chain/abi";
import samples from "@/chain/samples.json";
import people from "../../samples/people/people.json";
import { chain, EXAMPLE_CREATORS, IS_PRETEND, RPC_URLS, SOON, STOCKUP, STOCK_DECIMALS, tickerOf, tokenOf } from "./chain";
import { getCandles, getQuotes, priceAt } from "./market";
import { bandOf, MIN_POOL_USD, stockByTicker, STOCKS } from "./stocks";
import type { Band, CallView, Feed, StockView } from "./types";

export const publicClient = createPublicClient({ chain, transport: fallback(RPC_URLS.map((url) => http(url))) });

const PAGE = 200n;

/**
 * The line the browser check (e2e/flow_testnet.cjs) posts its clip with. That
 * clip is the project's own test, posted on the live test build and sold at
 * the end of the check; once sold it is left out of the feed, so visitors do
 * not see it. Keep the two in step.
 */
export const TEST_LINE = "Bought it as a guest. Now I hold it too.";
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

/** Every listed stock with its live price and chart. */
export async function getStocks(): Promise<StockView[]> {
  const [quotes, multipliers] = await Promise.all([getQuotes(), getMultipliers()]);
  const listed = STOCKS.filter((s) => (quotes.get(s.ticker)?.pool ?? 0) >= MIN_POOL_USD && (tokenOf(s.ticker) || SOON));

  return listed.map((s) => {
    const q = quotes.get(s.ticker)!;
    return {
      ticker: s.ticker,
      name: s.name,
      token: tokenOf(s.ticker) ?? s.address,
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
  if (!STOCKUP) return SOON ? exampleCalls(stocks) : [];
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
      if (!open[i] && c.line === TEST_LINE) return; // the browser check's own clip, done with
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
        calledPrice: null,
        closedPrice: null,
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
 * The example clips, shown in trial mode, before the test build's contracts
 * are up. Nothing here is on a chain, so each carries a made-up history from
 * people.json (how long ago it was posted, the band held, its buyers, and
 * when the creator sold, for the ones that did), counted back from now so it
 * never goes stale. The prices at those moments are the real ones, from the
 * charts. The app marks every one of these clips as an example.
 */
function exampleCalls(stocks: StockView[]): CallView[] {
  const listed = new Set(stocks.map((s) => s.ticker));
  const hashes = samples as Record<string, string>;
  // On the hour, so the same clip says the same thing for an hour at a time.
  const now = Math.floor(Date.now() / 3_600_000) * 3600;
  const calls = people.clips
    .map((clip, i): CallView | null => {
      const creator = EXAMPLE_CREATORS[clip.by];
      const video = hashes[clip.id];
      if (!creator || !video || !listed.has(clip.ticker)) return null;
      const h = clip.history;
      return {
        // The feed shows the newest first; the order is set below, by date.
        id: people.clips.length - i,
        creator: creator as `0x${string}`,
        ticker: clip.ticker,
        postedAt: now - h.postedHoursAgo * 3600,
        closedAt: h.soldHoursAgo ? now - h.soldHoursAgo * 3600 : 0,
        video: `/api/video/${video}`,
        line: clip.caption,
        buyers: h.buyers,
        creatorBuyers: 0,
        calledPrice: null,
        closedPrice: null,
        open: !h.soldHoursAgo,
        band: h.band as Band,
      };
    })
    .filter((c): c is CallView => c !== null);

  const totals = new Map<string, number>();
  for (const c of calls) totals.set(c.creator, (totals.get(c.creator) ?? 0) + c.buyers);
  for (const c of calls) c.creatorBuyers = totals.get(c.creator) ?? 0;
  return calls.sort((a, b) => b.postedAt - a.postedAt);
}

/**
 * Fills in what each call's stock cost when it was posted and when it closed,
 * from the hourly charts. A chart that is slow to come is not waited for: the
 * call goes out without those prices and has them on the next refresh.
 */
export async function withPrices(calls: CallView[], wait = 2500): Promise<CallView[]> {
  const quotes = await getQuotes();
  const tickers = [...new Set(calls.map((c) => c.ticker))];
  const late = new Promise<null>((r) => setTimeout(() => r(null), wait));
  const charts = new Map(
    await Promise.all(
      tickers.map(async (ticker) => {
        const stock = stockByTicker(ticker);
        const pair = quotes.get(ticker)?.pair;
        const candles = stock && pair ? await Promise.race([getCandles(stock, pair), late]) : null;
        return [ticker, candles ?? []] as const;
      }),
    ),
  );
  return calls.map((c) => {
    const candles = charts.get(c.ticker) ?? [];
    return {
      ...c,
      calledPrice: c.postedAt ? priceAt(candles, c.postedAt) : null,
      closedPrice: c.closedAt ? priceAt(candles, c.closedAt) : null,
    };
  });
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
  const calls = await withPrices(await getCalls(stocks));
  return { stocks, calls, canBuy: mayBuy(headers), at: Date.now() };
}
