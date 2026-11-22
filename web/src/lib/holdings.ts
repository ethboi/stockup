"use client";

import { erc20Abi, formatUnits, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { stockUpAbi } from "@/chain/abi";
import { STOCKUP, STOCK_DECIMALS, TRIAL, USDC, USDC_DECIMALS } from "./chain";
import { TRIAL_FLOOR_USD, useTrial } from "./trial";
import type { StockView } from "./types";

export type Holding = {
  stock: StockView;
  /** Raw token balance, 8 decimals. */
  balance: bigint;
  /** Shares: the token balance times the stock's multiplier. */
  shares: number;
  worth: number;
  /** The least a creator must hold to post a call, in raw units. */
  floor: bigint;
  /** The wallet's open call for this stock, or 0. */
  openCall: number;
};

/**
 * What a wallet holds of each listed stock, with the floor it needs to post
 * a call and any call it already has open. In trial mode it is what the
 * visitor's browser holds instead, in the same shape.
 */
export function useHoldings(address: Address | undefined, stocks: StockView[] | undefined) {
  const list = stocks ?? [];
  const enabled = !TRIAL && !!address && list.length > 0;
  const trial = useTrial();

  const query = useReadContracts({
    allowFailure: false,
    contracts: enabled
      ? [
          { address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [address] } as const,
          ...list.flatMap(
            (s) =>
              [
                { address: s.token, abi: erc20Abi, functionName: "balanceOf", args: [address] },
                { address: STOCKUP, abi: stockUpAbi, functionName: "floor", args: [s.token] },
                { address: STOCKUP, abi: stockUpAbi, functionName: "openCall", args: [address, s.token] },
              ] as const,
          ),
        ]
      : [],
    query: { enabled, refetchInterval: 20_000 },
  });

  if (TRIAL) {
    const units = (tokens: number) => BigInt(Math.round(tokens * 10 ** STOCK_DECIMALS));
    const holdings: Holding[] = list.map((stock) => {
      const tokens = trial.tokens[stock.ticker] ?? 0;
      return {
        stock,
        balance: units(tokens),
        shares: tokens * stock.multiplier,
        worth: tokens * stock.price,
        floor: units(TRIAL_FLOOR_USD / stock.price),
        openCall: trial.clips.find((c) => c.ticker === stock.ticker && !c.closedAt)?.id ?? 0,
      };
    });
    return { usdc: trial.cash, holdings, isLoading: false, refetch: () => {} };
  }

  const data = query.data as bigint[] | undefined;
  const usdc = data ? Number(formatUnits(data[0], USDC_DECIMALS)) : 0;
  const holdings: Holding[] = data
    ? list.map((stock, i) => {
        const balance = data[1 + i * 3];
        const tokens = Number(formatUnits(balance, STOCK_DECIMALS));
        return {
          stock,
          balance,
          shares: tokens * stock.multiplier,
          worth: tokens * stock.price,
          floor: data[2 + i * 3],
          openCall: Number(data[3 + i * 3]),
        };
      })
    : [];

  return { usdc, holdings, isLoading: enabled && query.isLoading, refetch: query.refetch };
}
