"use client";

import { useMemo } from "react";
import { useConnect, type Connector } from "wagmi";
import { chain } from "./chain";
import { useLang } from "./i18n";
import { GUEST_ID } from "./wagmi";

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
              : connector.name,
        main: connector.id === GUEST_ID,
      }));
  }, [connectors, t]);

  /** Connects on the chain the site runs against, so a wallet app is asked to switch to it. */
  const open = (connector: Connector, onSuccess?: () => void) =>
    connect({ connector, chainId: chain.id }, { onSuccess });

  return { choices, open, isPending, error };
}
