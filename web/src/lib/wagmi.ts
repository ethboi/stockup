"use client";

import { fallback, numberToHex, type Address } from "viem";
import { createConfig, createConnector, http, type CreateConnectorFn } from "wagmi";
import { baseAccount, injected } from "wagmi/connectors";
import { APP_NAME } from "./brand";
import { BROWSER_RPC, chain, IS_LOCAL, IS_TESTNET, PRETEND_ACCOUNTS, RPC_URLS } from "./chain";
import { guestAccount, guestProvider } from "./guest";

type Provider = { request(call: { method: string; params?: unknown }): Promise<unknown> };

/**
 * A wallet that lives in the site rather than in a wallet app. `address` is
 * asked for only when the wallet is used, and the choice is remembered across
 * reloads, but it never connects unasked.
 */
function siteWallet(id: string, name: string, address: () => Address, provider: Provider): CreateConnectorFn {
  const key = `stockup.${id}`;
  const remember = (on: boolean) => {
    try {
      if (on) localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
    } catch {}
  };

  return createConnector(() => ({
    id,
    name,
    type: "site-wallet",
    async connect() {
      remember(true);
      return { accounts: [address()], chainId: chain.id } as never;
    },
    async disconnect() {
      remember(false);
    },
    async getAccounts() {
      return [address()];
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

/**
 * A wallet for the local chain only. The Hardhat node signs for its own test
 * accounts, so this just names one of them and passes every request through.
 * It lets the whole buy flow run in a browser with no extension installed.
 */
function testWallet(id: string, name: string, address: Address): CreateConnectorFn {
  let nextId = 1;
  return siteWallet(id, name, () => address, {
    async request({ method, params }) {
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
  });
}

// The wallet's own usage reporting to Coinbase is turned off.
const BASE_ACCOUNT = { appName: APP_NAME, preference: { telemetry: false } };

/** The id of the guest wallet, for screens that treat it differently. */
export const GUEST_ID = "guest";

const local = PRETEND_ACCOUNTS as Record<"buyer" | "creatorA" | "creatorB", Address>;

const connectors: CreateConnectorFn[] = IS_LOCAL
  ? [
      testWallet("test-buyer", "Test buyer", local.buyer),
      testWallet("test-creator-a", "Aoi (test creator)", local.creatorA),
      testWallet("test-creator-b", "Ren (test creator)", local.creatorB),
    ]
  : IS_TESTNET
    ? [
        siteWallet(GUEST_ID, "Guest wallet", () => guestAccount().address, guestProvider),
        injected(),
        baseAccount(BASE_ACCOUNT),
      ]
    : [baseAccount(BASE_ACCOUNT), injected()];

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors,
  transports: { [chain.id]: fallback(RPC_URLS.map((url) => http(IS_LOCAL ? BROWSER_RPC : url))) } as never,
  ssr: true,
});
