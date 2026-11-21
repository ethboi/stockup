"use client";

import { useSyncExternalStore } from "react";
import type { Address, Hex } from "viem";
import type { Config } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { IS_TESTNET } from "./chain";

/**
 * Test funds for a wallet on the public test network: a little gas and $100
 * of stand-in dollars, handed out by the site (see app/api/guest).
 */

export type Funding = { state: "idle" | "asking" | "funded" | "failed"; dollars?: number; error?: string };

const IDLE: Funding = { state: "idle" };
let current: Funding = IDLE;
const listeners = new Set<() => void>();

function set(next: Funding) {
  current = next;
  listeners.forEach((listener) => listener());
}

/** Where the last request for test funds stands. */
export function useFunding(): Funding {
  return useSyncExternalStore(
    (changed) => {
      listeners.add(changed);
      return () => listeners.delete(changed);
    },
    () => current,
    () => IDLE,
  );
}

const inFlight = new Map<string, Promise<boolean>>();

/**
 * Asks the site to fund a wallet and waits until the funds have landed.
 * True if anything was sent. Asking twice at once for the same wallet waits
 * on the same request.
 */
export function getTestFunds(config: Config, address: Address): Promise<boolean> {
  if (!IS_TESTNET) return Promise.resolve(false);
  const key = address.toLowerCase();
  const running = inFlight.get(key);
  if (running) return running;

  const job = (async () => {
    set({ state: "asking" });
    try {
      const res = await fetch("/api/guest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        funded?: boolean;
        hash?: Hex;
        dollars?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(body.error ?? "Test funds could not be sent.");
      if (!body.funded || !body.hash) {
        set(IDLE);
        return false;
      }
      await waitForTransactionReceipt(config, { hash: body.hash });
      set({ state: "funded", dollars: body.dollars });
      return true;
    } catch (err) {
      set({ state: "failed", error: err instanceof Error ? err.message : undefined });
      return false;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, job);
  return job;
}

/** Puts a finished or failed request out of sight. */
export function clearFunding() {
  if (current.state !== "asking") set(IDLE);
}
