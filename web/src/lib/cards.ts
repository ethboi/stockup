"use client";

import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import { cardsAbi } from "@/chain/abi";
import samples from "@/chain/samples.json";
import { CARDS } from "./chain";
import type { CallView } from "./types";

/**
 * The collectible cards (PopChingCards): one for each call, collected once by
 * each wallet that bought through it, or by the creator who posted it. A
 * trader's calls make a set.
 */

export type CardState = {
  /** The edition this wallet collected, or 0 if it has not. */
  edition: number;
  /** Whether this wallet may collect it now. */
  canCollect: boolean;
  /** How many wallets have collected it. */
  collected: number;
};

/** Each call's card, as seen by `address`, by call id. Empty where cards are not deployed. */
export function useCards(address: Address | undefined, calls: CallView[] | undefined) {
  const ids = (calls ?? []).map((c) => BigInt(c.id));
  const enabled = !!CARDS && ids.length > 0;
  const who = address ?? "0x0000000000000000000000000000000000000000";
  const query = useReadContracts({
    allowFailure: false,
    contracts: enabled
      ? ids.flatMap(
          (id) =>
            [
              { address: CARDS!, abi: cardsAbi, functionName: "editionOf", args: [id, who] },
              { address: CARDS!, abi: cardsAbi, functionName: "canCollect", args: [id, who] },
              { address: CARDS!, abi: cardsAbi, functionName: "collected", args: [id] },
            ] as const,
        )
      : [],
    query: { enabled, refetchInterval: 30_000 },
  });

  const data = query.data as (number | boolean)[] | undefined;
  const cards = new Map<number, CardState>();
  if (data) {
    ids.forEach((id, i) => {
      cards.set(Number(id), {
        edition: address ? Number(data[i * 3]) : 0,
        canCollect: !!address && Boolean(data[i * 3 + 1]),
        collected: Number(data[i * 3 + 2]),
      });
    });
  }
  return { cards, ready: !enabled || !!data, refetch: query.refetch };
}

const clipByHash = new Map(Object.entries(samples as Record<string, string>).map(([clip, hash]) => [hash, clip]));

/** A still of the call's clip, for the example clips that have one (public/og). */
export function stillOf(call: CallView): string | undefined {
  const hash = call.video?.split("/").pop();
  const clip = hash ? clipByHash.get(hash) : undefined;
  return clip ? `/og/${clip}.jpg` : undefined;
}
