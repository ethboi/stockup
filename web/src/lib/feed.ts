import "server-only";
import { cacheLife } from "next/cache";
import { createPublicClient, formatUnits, http } from "viem";
import { base } from "viem/chains";
import { stockUpAbi } from "@/chain/abi";
import samples from "@/chain/samples.json";
import people from "../../samples/people/people.json";
import { chain, EXAMPLE_CREATORS, IS_PRETEND, SOON, STOCKUP, STOCK_DECIMALS, tickerOf, tokenOf } from "./chain";
import { serverTransport } from "./rpc-server";
import { getCandles, getQuotes, priceAt } from "./market";
import { bandOf, MIN_POOL_USD, stockByTicker, STOCKS } from "./stocks";
import type { Band, CallView, Feed, StockView } from "./types";

export const publicClient = createPublicClient({ chain, transport: serverTransport() });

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
const baseClient =
  chain.id === base.id
    ? publicClient
    : createPublicClient({ chain: base, transport: http(process.env.NEXT_PUBLIC_BASE_RPC || "https://mainnet.base.org") });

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

type ChainCalls = {
  pages: { from: bigint; calls: readonly ChainCall[]; open: readonly boolean[]; holds: readonly bigint[] }[];
  buyersOf: Map<string, number>;
};
type ChainCall = Awaited<ReturnType<typeof readPage>>[0][number];

const readPage = (from: bigint) =>
  publicClient.readContract({ address: STOCKUP, abi: stockUpAbi, functionName: "page", args: [from, PAGE] });

// Every page view and API call reads all the calls, so one read is shared for
// a few seconds, and requests that arrive together wait on the same one.
// Short enough that a new clip or buy shows almost at once.
const CALLS_TTL = 4_000;
const cg = globalThis as unknown as { __stockupCalls?: { at: number; value: Promise<ChainCalls> } };

function readCalls(): Promise<ChainCalls> {
  const hit = cg.__stockupCalls;
  if (hit && Date.now() - hit.at < CALLS_TTL) return hit.value;
  const value = (async () => {
    const count = await publicClient.readContract({ address: STOCKUP, abi: stockUpAbi, functionName: "callCount" });
    const pages: ChainCalls["pages"] = [];
    for (let from = 1n; from <= count; from += PAGE) {
      const [calls, open, holds] = await readPage(from);
      pages.push({ from, calls, open, holds });
    }
    const creators = [...new Set(pages.flatMap((p) => p.calls.map((c) => c.creator)))];
    const totals =
      creators.length === 0
        ? []
        : await publicClient.multicall({
            contracts: creators.map((creator) => ({
              address: STOCKUP,
              abi: stockUpAbi,
              functionName: "buyersOf" as const,
              args: [creator] as const,
            })),
            allowFailure: false,
          });
    return { pages, buyersOf: new Map(creators.map((c, i) => [c, Number(totals[i])])) };
  })();
  cg.__stockupCalls = { at: Date.now(), value };
  // A failed read is not kept: the next request tries again.
  value.catch(() => {
    if (cg.__stockupCalls?.value === value) delete cg.__stockupCalls;
  });
  return value;
}

/** Every call on the contract, newest first, joined with live prices. */
export async function getCalls(stocks: StockView[]): Promise<CallView[]> {
  if (!STOCKUP) return SOON ? exampleCalls(stocks) : [];
  const byTicker = new Map(stocks.map((s) => [s.ticker, s]));
  const read = await readCalls();

  const views: CallView[] = [];
  for (const { from, calls, open, holds } of read.pages) {
    calls.forEach((c, i) => {
      const ticker = tickerOf(c.stock);
      const stock = ticker ? byTicker.get(ticker) : undefined;
      if (!ticker || !stock) return; // delisted, or its pool is too small today
      if (IS_PRETEND && !open[i] && c.line === TEST_LINE) return; // the browser check's own clip, done with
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

  for (const v of views) v.creatorBuyers = read.buyersOf.get(v.creator) ?? 0;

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
  // Vercel's edge sets the country on every request, and a visitor cannot
  // set it themselves. If it is missing anyway, the visitor could be anywhere,
  // so a site with countries to block refuses rather than lets them through.
  if (!country) return BLOCKED.size === 0 || !process.env.VERCEL;
  return !BLOCKED.has(country);
}

/** The feed as every visitor sees it: no per-visitor parts. */
export type SharedFeed = Omit<Feed, "canBuy">;

/**
 * The feed kept in the host's cache for a minute or so, for pages that show
 * clips in their first HTML instead of waiting for the browser to ask. The
 * browser still asks for the live feed (with whether this visitor may buy)
 * as soon as the page runs. A failed read comes back as null, kept for a few
 * seconds only. It is not thrown: an error inside a cached function stops the
 * build when the home page is prerendered, even though the page catches it.
 */
export async function getSharedFeed(): Promise<SharedFeed | null> {
  "use cache";
  try {
    const stocks = await getStocks();
    const calls = await withPrices(await getCalls(stocks));
    cacheLife({ stale: 30, revalidate: 60, expire: 3_600 });
    return { stocks, calls, at: Date.now() };
  } catch (err) {
    console.error("shared feed failed", err);
    cacheLife({ stale: 0, revalidate: 10, expire: 60 });
    return null;
  }
}

export async function getFeed(headers: Headers): Promise<Feed> {
  const stocks = await getStocks();
  const calls = await withPrices(await getCalls(stocks));
  return { stocks, calls, canBuy: mayBuy(headers), at: Date.now() };
}
