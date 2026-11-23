"use client";

import { useCallback, useMemo } from "react";
import type { Address } from "viem";
import { useAccount, useConnect, type Connector } from "wagmi";
import { chain, TRIAL, TRIAL_WALLET } from "./chain";
import { useMounted } from "./hooks";
import { useLang } from "./i18n";
import { isTrialWallet, nameOf } from "./names";
import { useTrial } from "./trial";
import { GUEST_ID } from "./wagmi";

/**
 * The wallet the visitor acts as. In trial mode that is the trial's stand-in,
 * once they have claimed their dollars. Otherwise it is the connected wallet,
 * which is only known in the browser: the server render and the first client
 * render both show nobody.
 */
export function useMe(): Address | undefined {
  const mounted = useMounted();
  const account = useAccount();
  const trial = useTrial();
  if (TRIAL) return trial.started ? TRIAL_WALLET : undefined;
  return mounted ? account.address : undefined;
}

/** What to call a wallet, in the visitor's language: their own trial wallet is "You". */
export function useNames(): (address: string) => string {
  const { t } = useLang();
  return useCallback((address: string) => (isTrialWallet(address) ? t("you") : nameOf(address)), [t]);
}

/** A wallet a visitor can connect, under the name it is offered by. */
export type WalletChoice = { connector: Connector; label: string; main: boolean };

/**
 * The wallets to offer, in order. The guest wallet comes first where there
 * is one. A plain "browser wallet" is only offered when the browser has one
 * and it has not already announced itself by name.
 */
export function useWallets() {
  const { t } = useLang();
  const { connectors, connect, isPending, error } = useConnect();

  const choices = useMemo<WalletChoice[]>(() => {
    const named = connectors.some((c) => c.type === "injected" && c.id !== "injected");
    const hasBrowserWallet = typeof window !== "undefined" && "ethereum" in window;
    return connectors
      .filter((c) => c.id !== "injected" || (hasBrowserWallet && !named))
      .map((connector) => ({
        connector,
        label:
          connector.id === GUEST_ID
            ? t("guestWallet")
            : connector.id === "injected"
              ? t("browserWallet")
              : // Coinbase renamed Base Account to Coinbase Wallet; its sign-in window says so.
                connector.id === "baseAccount"
                ? "Coinbase Wallet"
                : connector.name,
        main: connector.id === GUEST_ID,
      }));
  }, [connectors, t]);

  /** Connects on the chain the site runs against, so a wallet app is asked to switch to it. */
  const open = (connector: Connector, onSuccess?: () => void) =>
    connect({ connector, chainId: chain.id }, { onSuccess });

  return { choices, open, isPending, error };
}
