"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import { TRIAL } from "./chain";
import { useTrial, withTrial } from "./trial";
import type { Candle, Feed } from "./types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

/**
 * Every listed stock and every call, refreshed every half minute. In trial
 * mode the visitor's own clips, which only their browser knows about, are
 * added in.
 */
export function useFeed() {
  const query = useQuery({
    queryKey: ["feed"],
    queryFn: () => getJson<Feed>("/api/feed"),
    refetchInterval: 30_000,
  });
  const trial = useTrial();
  const data = useMemo(
    () => (TRIAL && query.data ? withTrial(query.data, trial) : query.data),
    [query.data, trial],
  );
  return { data, error: query.error, isLoading: query.isLoading };
}

const candlesQuery = (ticker: string) => ({
  queryKey: ["candles", ticker],
  queryFn: async () => (await getJson<{ candles: Candle[] }>(`/api/candles?ticker=${ticker}`)).candles,
  staleTime: 5 * 60_000,
});

/** Hourly candles for a stock. Asks again sooner if the chart feed was down. */
export function useCandles(ticker: string, enabled = true) {
  return useQuery({
    ...candlesQuery(ticker),
    enabled,
    refetchInterval: (query) => (query.state.data?.length ? 10 * 60_000 : 20_000),
  });
}

/** Hourly candles for several stocks, in the order asked for. */
export function useCandlesFor(tickers: string[]): (Candle[] | undefined)[] {
  return useQueries({ queries: tickers.map(candlesQuery) }).map((q) => q.data);
}

/** The price at a moment in the past, or null if the candles do not reach it. */
export function priceAt(candles: Candle[] | undefined, unix: number): number | null {
  if (!candles?.length || unix < candles[0][0]) return null;
  let found = candles[0];
  for (const c of candles) {
    if (c[0] > unix) break;
    found = c;
  }
  return found[4];
}

/** False on the server and on the first client render, true after. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

const never = () => () => {};

const REDUCE = "(prefers-reduced-motion: reduce)";

/** True when the visitor has asked their device for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(REDUCE);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}
