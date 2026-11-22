import type React from "react";
import registry from "./stocks.json";
import type { Band } from "./types";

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

const HUES = ["var(--hue-amber)", "var(--hue-sky)", "var(--hue-rose)", "var(--hue-mint)", "var(--hue-violet)"];

/** Each stock has one colour of its own, the same wherever it is drawn. */
export function hueOf(ticker: string): string {
  const index = STOCKS.findIndex((s) => s.ticker === ticker.toUpperCase());
  return HUES[(index < 0 ? ticker.length : index) % HUES.length];
}

/** The same, as a style that sets `--hue` on an element. */
export function hueStyle(ticker: string): React.CSSProperties {
  return { "--hue": hueOf(ticker) } as React.CSSProperties;
}

/** The band a holding is shown as: what it is worth, rounded down to $10, $100 and so on. */
export function bandOf(dollars: number): Band {
  if (dollars >= 10_000) return 10000;
  if (dollars >= 1_000) return 1000;
  if (dollars >= 100) return 100;
  if (dollars >= 10) return 10;
  return 0;
}
