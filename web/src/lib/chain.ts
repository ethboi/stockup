import { base, baseSepolia, hardhat } from "viem/chains";
import type { Address } from "viem";
import local from "@/chain/local.json";
import testnet from "@/chain/testnet.json";
import mainnet from "@/chain/base.json";
import { STOCKS } from "./stocks";

/**
 * The site runs against one of three chains, chosen by NEXT_PUBLIC_CHAIN.
 *
 * "local" (the default) is a Hardhat node on this machine. "testnet" is Base
 * Sepolia, the public test network. Both use stand-in tokens set up by
 * contracts/scripts/dev-chain.ts, so no real money moves on either. "base"
 * is Base mainnet with the real stock tokens.
 *
 * Prices come from the live market in all three.
 */
export type Mode = "local" | "testnet" | "base";

const asked = process.env.NEXT_PUBLIC_CHAIN;
export const MODE: Mode = asked === "base" || asked === "testnet" ? asked : "local";

/** The chain on this machine, where the node signs for its own test wallets. */
export const IS_LOCAL = MODE === "local";
/** The public test network. */
export const IS_TESTNET = MODE === "testnet";
/** Stand-in tokens and a stand-in router: nothing bought here is real. */
export const IS_PRETEND = MODE !== "base";

type Deployment = {
  chainId: number;
  rpc?: string;
  stockUp: string;
  usdc: string;
  router: string;
  /** Hands guests gas and test dollars. Public test network only. */
  desk?: string;
  /** PopChingCards: a collectible card for each call. */
  cards?: string;
  tokens: Record<string, string>;
  accounts: Partial<Record<"owner" | "creatorA" | "buyer" | "creatorB" | "sponsor", string>>;
  /** The example creators the feed was set up with, by their key in samples/people. */
  creators?: Record<string, string>;
};

const pretend: Deployment = IS_TESTNET ? testnet : local;

export const chain = IS_LOCAL ? hardhat : IS_TESTNET ? baseSepolia : base;

const TESTNET_RPC = process.env.NEXT_PUBLIC_TESTNET_RPC || "https://sepolia.base.org";
const BASE_RPC = process.env.NEXT_PUBLIC_BASE_RPC ?? "https://mainnet.base.org";

export const RPC_URL = IS_LOCAL ? local.rpc : IS_TESTNET ? TESTNET_RPC : BASE_RPC;

/**
 * Every address chain requests may go to, first choice first. The public test
 * network's own address limits how often it can be asked, so a second public
 * one stands behind it unless a single address was set by hand.
 */
export const RPC_URLS: string[] =
  IS_TESTNET && !process.env.NEXT_PUBLIC_TESTNET_RPC ? [RPC_URL, "https://base-sepolia-rpc.publicnode.com"] : [RPC_URL];

/**
 * The address a browser sends chain requests to. The local test chain is
 * reached through the site itself (see app/api/rpc), so the site also works
 * from another device on the same network.
 */
export const BROWSER_RPC = IS_LOCAL ? "/api/rpc" : RPC_URL;

/**
 * On Base the addresses come from src/chain/base.json, written by
 * contracts/scripts/deploy-base.ts; NEXT_PUBLIC_ variables can stand in for it.
 */
const onBase = (name: string | undefined, saved: string) => (name || saved || undefined) as Address | undefined;

export const STOCKUP = (IS_PRETEND ? pretend.stockUp : onBase(process.env.NEXT_PUBLIC_STOCKUP_ADDRESS, mainnet.stockUp)) as Address;

/** False until the contracts are up on the chain the site is set to. */
export const READY = !!STOCKUP;

/**
 * The public test build before its contracts are up: the feed can be looked
 * at, with the example clips and live prices, but nothing can be bought yet.
 */
export const SOON = IS_TESTNET && !READY;

/**
 * Trial mode: the app with nothing behind it but the visitor's own browser.
 * A visitor claims pretend dollars, buys at the live prices, posts a clip and
 * sells, and all of it is kept in that browser (see lib/trial). It is what
 * the test build runs as until its contracts are up.
 */
export const TRIAL = SOON;

/** Who the visitor is in trial mode. Not a real wallet: the bytes spell "trial". */
export const TRIAL_WALLET: Address = "0x000000000000000000000000000000747269616c";

export const USDC = (IS_PRETEND ? pretend.usdc : "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913") as Address;

/** The swap router buys are routed through. On Base this is KyberSwap's. */
export const ROUTER = (IS_PRETEND ? pretend.router : "0x6131B5fae19EA4f9D964eAc0408E4408b66337b5") as Address;

/** PopChingCards, the collectible card for each call, where it is deployed. */
export const CARDS = (IS_PRETEND ? pretend.cards : onBase(process.env.NEXT_PUBLIC_CARDS_ADDRESS, mainnet.cards)) as Address | undefined;

/** The contract that gives a guest gas and test dollars, where there is one. */
export const DESK = (IS_TESTNET ? pretend.desk : undefined) as Address | undefined;

export const USDC_DECIMALS = 6;
export const STOCK_DECIMALS = 8;

/** The token address for a ticker on the chain the site is running against. */
export function tokenOf(ticker: string): Address | undefined {
  if (IS_PRETEND) return pretend.tokens[ticker] as Address | undefined;
  return STOCKS.find((s) => s.ticker === ticker)?.address;
}

const tickerByToken = new Map<string, string>(
  STOCKS.map((s) => [(IS_PRETEND ? pretend.tokens[s.ticker] : s.address)?.toLowerCase() ?? "", s.ticker]),
);

export function tickerOf(token: string): string | undefined {
  return tickerByToken.get(token.toLowerCase());
}

/** The wallets the stand-in feed was set up with. Empty on Base. */
export const PRETEND_ACCOUNTS: Deployment["accounts"] = IS_PRETEND ? pretend.accounts : {};

/** Where a transaction can be looked up, on chains that have an explorer. */
export const EXPLORER = IS_LOCAL ? null : chain.blockExplorers?.default.url ?? null;

/** The example creators on the test chains: key to wallet. Empty on Base. */
export const EXAMPLE_CREATORS: Record<string, string> = IS_PRETEND ? (pretend.creators ?? {}) : {};

