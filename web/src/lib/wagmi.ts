"use client";

import { APP_NAME } from "./brand";
import { numberToHex, type Address } from "viem";
import { createConfig, createConnector, http, type CreateConnectorFn } from "wagmi";
import { baseAccount, injected } from "wagmi/connectors";
import { BROWSER_RPC, chain, IS_LOCAL, LOCAL_ACCOUNTS } from "./chain";

/**
 * A wallet for the local chain only. The Hardhat node signs for its own test
 * accounts, so this just names one of them and passes every request through.
 * It lets the whole buy flow run in a browser with no extension installed.
 */
function testWallet(id: string, name: string, address: Address): CreateConnectorFn {
  let nextId = 1;
  // Remember the choice across reloads, but never connect unasked.
  const key = `stockup.${id}`;
  const remember = (on: boolean) => {
    try {
      if (on) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {}
  };
  const provider = {
    async request({ method, params }: { method: string; params?: unknown }) {
      if (method === "eth_accounts" || method === "eth_requestAccounts") return [address];
      if (method === "eth_chainId") return numberToHex(chain.id);
      if (method === "wallet_switchEthereumChain") return null;

      const res = await fetch(BROWSER_RPC, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params: params ?? [] }),
      });
      const body = await res.json();
      if (body.error) throw Object.assign(new Error(body.error.message), body.error);
      return body.result;
    },
  };

  return createConnector(() => ({
    id,
    name,
    type: "test-wallet",
    async connect() {
      remember(true);
      return { accounts: [address], chainId: chain.id } as never;
    },
    async disconnect() {
      remember(false);
    },
    async getAccounts() {
      return [address];
    },
    async getChainId() {
      return chain.id;
    },
    async getProvider() {
      return provider;
    },
    async isAuthorized() {
      try {
        return localStorage.getItem(key) === "1";
      } catch {
        return false;
      }
    },
    onAccountsChanged() {},
    onChainChanged() {},
    onDisconnect() {},
  }));
}

const connectors: CreateConnectorFn[] = IS_LOCAL
  ? [
      testWallet("test-buyer", "Test buyer", LOCAL_ACCOUNTS.buyer),
      testWallet("test-creator-a", "Aoi (test creator)", LOCAL_ACCOUNTS.creatorA),
      testWallet("test-creator-b", "Ren (test creator)", LOCAL_ACCOUNTS.creatorB),
    ]
  : [baseAccount({ appName: APP_NAME }), injected()];

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors,
  transports: { [chain.id]: http(BROWSER_RPC) } as never,
  ssr: true,
});
