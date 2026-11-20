"use client";

import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { Candle, Feed } from "./types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

/** Every listed stock and every call, refreshed every half minute. */
export function useFeed() {
  return useQuery({
    queryKey: ["feed"],
    queryFn: () => getJson<Feed>("/api/feed"),
    refetchInterval: 30_000,
  });
}

/** Hourly candles for a stock. Asks again sooner if the chart feed was down. */
export function useCandles(ticker: string, enabled = true) {
  return useQuery({
    queryKey: ["candles", ticker],
    queryFn: async () => (await getJson<{ candles: Candle[] }>(`/api/candles?ticker=${ticker}`)).candles,
    enabled,
    staleTime: 5 * 60_000,
    refetchInterval: (query) => (query.state.data?.length ? 10 * 60_000 : 20_000),
  });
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
