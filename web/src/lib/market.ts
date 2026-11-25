import "server-only";
import { cacheLife } from "next/cache";
import shipped from "./logos.json";
import { STOCKS, type Stock } from "./stocks";
import type { Candle } from "./types";

/**
 * Live prices for the stock tokens, read from their pools on Base.
 *
 * DexScreener gives price, 24-hour change and pool size for every stock in
 * one request. GeckoTerminal gives hourly candles, one request per pool.
 * Both are free and need no key, so results are held in memory and reused.
 */

export type Quote = {
  ticker: string;
  price: number;
  change: number;
  pool: number;
  volume: number;
  /** Address of the pool the numbers come from. */
  pair: string;
};

const USDC_BASE = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const QUOTE_TTL = 45_000;
const CANDLE_TTL = 10 * 60_000;
const CANDLE_HOURS = 240;

type Slot<T> = { at: number; value: T; pending?: Promise<T> };
type Cache = {
  quotes?: Slot<Map<string, Quote>>;
  candles: Map<string, Slot<Candle[]>>;
  logos?: Slot<Map<string, string>>;
};

// Kept on globalThis so it survives hot reloads in development.
const g = globalThis as unknown as { __stockupMarket?: Cache };
const cache: Cache = (g.__stockupMarket ??= { candles: new Map() });

const FETCH_TIMEOUT_MS = 10_000;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
  return res.json();
}

type DexPair = {
  pairAddress: string;
  baseToken: { address: string };
  quoteToken: { address: string };
  priceUsd?: string;
  priceChange?: { h24?: number };
  liquidity?: { usd?: number };
  volume?: { h24?: number };
};

async function fetchQuotes(): Promise<Map<string, Quote>> {
  const byAddress = new Map(STOCKS.map((s) => [s.address.toLowerCase(), s]));
  const best = new Map<string, Quote>();

  // Keeps a pool if it is the stock's largest one against USDC so far.
  const consider = (p: DexPair) => {
    const stock = byAddress.get(p.baseToken.address.toLowerCase());
    if (!stock || p.quoteToken.address.toLowerCase() !== USDC_BASE) return;
    const pool = p.liquidity?.usd ?? 0;
    const price = Number(p.priceUsd);
    if (!Number.isFinite(price) || price <= 0) return;
    const prev = best.get(stock.ticker);
    if (prev && prev.pool >= pool) return;
    best.set(stock.ticker, {
      ticker: stock.ticker,
      price,
      change: p.priceChange?.h24 ?? 0,
      pool,
      volume: p.volume?.h24 ?? 0,
      pair: p.pairAddress,
    });
  };

  const addresses = STOCKS.map((s) => s.address).join(",");
  const pairs = (await getJson(`https://api.dexscreener.com/tokens/v1/base/${addresses}`)) as DexPair[];
  pairs.forEach(consider);

  // Asked about many tokens at once, the feed answers with one pool each, and
  // that pool is not always the USDC one. A stock left without one is asked
  // about on its own, which lists all of its pools.
  const missing = STOCKS.filter((s) => !best.has(s.ticker));
  await Promise.all(
    missing.map(async (s) => {
      try {
        const all = (await getJson(`https://api.dexscreener.com/token-pairs/v1/base/${s.address}`)) as DexPair[];
        all.forEach(consider);
      } catch {} // it stays unlisted until the next look
    }),
  );
  return best;
}

/** Quotes for every stock with a USDC pool, keyed by ticker. */
export async function getQuotes(): Promise<Map<string, Quote>> {
  const slot = cache.quotes;
  const now = Date.now();
  if (slot && now - slot.at < QUOTE_TTL) return slot.value;
  if (slot?.pending) return slot.pending;

  const pending = fetchQuotes()
    .then((value) => {
      cache.quotes = { at: Date.now(), value };
      return value;
    })
    .catch((err) => {
      // Keep serving the last good quotes if the feed hiccups.
      if (slot) {
        cache.quotes = { at: slot.at, value: slot.value };
        return slot.value;
      }
      cache.quotes = undefined;
      throw err;
    });

  cache.quotes = { at: slot?.at ?? 0, value: slot?.value ?? new Map(), pending };
  return pending;
}

// GeckoTerminal turns away bursts, so candle requests go out one at a time.
let candleQueue: Promise<unknown> = Promise.resolve();
function queued<T>(job: () => Promise<T>): Promise<T> {
  const run = candleQueue.then(job, job);
  candleQueue = run.then(
    () => new Promise((r) => setTimeout(r, 350)),
    () => new Promise((r) => setTimeout(r, 350)),
  );
  return run;
}

async function fetchCandles(stock: Stock, pair: string): Promise<Candle[]> {
  const url =
    `https://api.geckoterminal.com/api/v2/networks/base/pools/${pair}/ohlcv/hour` +
    `?aggregate=1&limit=${CANDLE_HOURS}&currency=usd&token=${stock.address}`;
  const body = (await getJson(url)) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
  const list = body.data?.attributes?.ohlcv_list ?? [];
  return list
    .map((c) => [c[0], c[1], c[2], c[3], c[4]] as Candle)
    .filter((c) => c.every(Number.isFinite))
    .sort((a, b) => a[0] - b[0]);
}

/**
 * The same candles, kept in the host's shared cache, so a server that has just
 * started (as one often has when a crawler asks for a share card) need not ask
 * GeckoTerminal, which turns away bursts. A failed or empty answer comes back
 * as null and is kept for a minute only. It is not thrown: an error inside a
 * cached function stops the build when the home page is prerendered, even
 * though the page catches it.
 */
async function sharedCandles(stock: Stock, pair: string): Promise<Candle[] | null> {
  "use cache: remote";
  const list = await fetchCandles(stock, pair).catch(() => []);
  if (list.length === 0) {
    cacheLife({ stale: 30, revalidate: 60, expire: 120 });
    return null;
  }
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  return list;
}

/** Hourly candles for a stock, oldest first. Empty if the feed is down. */
export async function getCandles(stock: Stock, pair: string): Promise<Candle[]> {
  const slot = cache.candles.get(stock.ticker);
  const now = Date.now();
  if (slot && now - slot.at < CANDLE_TTL) return slot.value;
  if (slot?.pending) return slot.pending;

  const pending = queued(() => sharedCandles(stock, pair))
    .then((value) => {
      if (!value) throw new Error(`no candles for ${stock.ticker}`);
      cache.candles.set(stock.ticker, { at: Date.now(), value });
      return value;
    })
    .catch(() => {
      // Try again in a minute, serving whatever we had.
      const value = slot?.value ?? [];
      cache.candles.set(stock.ticker, { at: Date.now() - CANDLE_TTL + 60_000, value });
      return value;
    });

  cache.candles.set(stock.ticker, { at: slot?.at ?? 0, value: slot?.value ?? [], pending });
  return pending;
}

/** The price at a moment in the past, from the candles, or null if out of range. */
export function priceAt(candles: Candle[], unix: number): number | null {
  if (candles.length === 0 || unix < candles[0][0]) return null;
  let found = candles[0];
  for (const c of candles) {
    if (c[0] > unix) break;
    found = c;
  }
  return found[4];
}

const LOGO_TTL = 12 * 3600_000;
/** The only places a logo may be fetched from. */
const LOGO_HOSTS = new Set(["coin-images.coingecko.com", "assets.geckoterminal.com", "cdn.dexscreener.com"]);

async function fetchLogos(): Promise<Map<string, string>> {
  const addresses = STOCKS.map((s) => s.address).join(",");
  const body = (await queued(() =>
    getJson(`https://api.geckoterminal.com/api/v2/networks/base/tokens/multi/${addresses}`),
  )) as { data?: { attributes?: { address?: string; image_url?: string } }[] };

  const byAddress = new Map(STOCKS.map((s) => [s.address.toLowerCase(), s.ticker]));
  const logos = new Map<string, string>();
  for (const token of body.data ?? []) {
    const ticker = byAddress.get(token.attributes?.address?.toLowerCase() ?? "");
    const url = token.attributes?.image_url;
    if (!ticker || !url) continue;
    try {
      if (LOGO_HOSTS.has(new URL(url).host)) logos.set(ticker, url);
    } catch {}
  }
  return logos;
}

/**
 * Where each stock token's own logo is published, keyed by ticker. These are
 * the pictures the token issuer registered, the same ones wallets show.
 */
export async function getLogos(): Promise<Map<string, string>> {
  const live = await getLiveLogos();
  // The addresses as they were when the site was built stand in for any the
  // live lookup did not return, so a slow GeckoTerminal never costs a logo.
  return new Map([...Object.entries(shipped as Record<string, string>), ...live]);
}

async function getLiveLogos(): Promise<Map<string, string>> {
  const slot = cache.logos;
  if (slot && slot.value.size > 0 && Date.now() - slot.at < LOGO_TTL) return slot.value;
  if (slot?.pending) return slot.pending;

  const pending = fetchLogos()
    .then((value) => {
      cache.logos = { at: Date.now(), value: value.size > 0 ? value : (slot?.value ?? value) };
      return cache.logos.value;
    })
    .catch(() => {
      cache.logos = slot ? { at: slot.at, value: slot.value } : undefined;
      return slot?.value ?? new Map<string, string>();
    });
  cache.logos = { at: slot?.at ?? 0, value: slot?.value ?? new Map(), pending };
  return pending;
}

