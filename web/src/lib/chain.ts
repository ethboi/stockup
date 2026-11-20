import { base, hardhat } from "viem/chains";
import type { Address } from "viem";
import local from "@/chain/local.json";
import { STOCKS } from "./stocks";

/**
 * The site runs against one of two chains.
 *
 * "local" is a Hardhat node with stand-in tokens (see contracts/scripts/
 * dev-chain.ts). "base" is Base mainnet with the real stock tokens.
 * Prices come from the live market in both.
 */
export const IS_LOCAL = process.env.NEXT_PUBLIC_CHAIN !== "base";

export const chain = IS_LOCAL ? hardhat : base;

export const RPC_URL = IS_LOCAL ? local.rpc : (process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org");

/**
 * The address a browser sends chain requests to. The local test chain is
 * reached through the site itself (see app/api/rpc), so the site also works
 * from another device on the same network.
 */
export const BROWSER_RPC = IS_LOCAL ? "/api/rpc" : RPC_URL;

export const STOCKUP = (IS_LOCAL ? local.stockUp : process.env.NEXT_PUBLIC_STOCKUP_ADDRESS) as Address;

export const USDC = (IS_LOCAL ? local.usdc : "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913") as Address;

/** The swap router buys are routed through. On Base this is KyberSwap's. */
export const ROUTER = (IS_LOCAL ? local.router : "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5") as Address;

export const USDC_DECIMALS = 6;
export const STOCK_DECIMALS = 8;

const localTokens = local.tokens as Record<string, string>;

/** The token address for a ticker on the chain the site is running against. */
export function tokenOf(ticker: string): Address | undefined {
  if (IS_LOCAL) return localTokens[ticker] as Address | undefined;
  return STOCKS.find((s) => s.ticker === ticker)?.address;
}

const tickerByToken = new Map<string, string>(
  STOCKS.map((s) => [(IS_LOCAL ? localTokens[s.ticker] : s.address)?.toLowerCase() ?? "", s.ticker]),
);

export function tickerOf(token: string): string | undefined {
  return tickerByToken.get(token.toLowerCase());
}

/** Test wallets that exist only on the local chain. */
export const LOCAL_ACCOUNTS = local.accounts as Record<"owner" | "creatorA" | "buyer" | "creatorB", Address>;
