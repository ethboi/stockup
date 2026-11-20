import registry from "./stocks.json";

export type Stock = {
  ticker: string;
  /** On-chain symbol on Base, the ticker with a "c" on the end. */
  symbol: string;
  name: string;
  ja: string;
  /** The stock token on Base mainnet. */
  address: `0x${string}`;
};

export const STOCKS = registry as Stock[];

const byTickerMap = new Map(STOCKS.map((s) => [s.ticker, s]));

export function stockByTicker(ticker: string): Stock | undefined {
  return byTickerMap.get(ticker.toUpperCase());
}

/** A stock is only sold while its main USDC pool on Base holds this much. */
export const MIN_POOL_USD = 200_000;
