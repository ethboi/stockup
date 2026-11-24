"use client";

import { Attribution } from "ox/erc8021";
import { erc20Abi, parseEventLogs, type Address, type Hex } from "viem";
import type { Config } from "wagmi";
import { estimateGas, readContract, sendTransaction, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { cardsAbi, stockUpAbi } from "@/chain/abi";
import { CARDS, ROUTER, STOCKUP, STOCK_DECIMALS, TRIAL, USDC, USDC_DECIMALS, tokenOf } from "./chain";
import { getTrial, trialBuy, trialSell } from "./trial";
import type { BuyQuote, Feed, SellQuote } from "./types";

/**
 * Every transaction the site sends carries PopChing's Builder Code, so Base
 * counts it towards the app. The code comes from base.dev once registered.
 */
const builderCode = process.env.NEXT_PUBLIC_BUILDER_CODE;
const dataSuffix: Hex | undefined = builderCode ? Attribution.toDataSuffix({ codes: [builderCode] }) : undefined;

export class TradeError extends Error {
  constructor(
    public kind: "funds" | "rejected" | "closed" | "blocked" | "upload" | "failed",
    message: string,
    public detail?: { have: bigint; need: bigint },
  ) {
    super(message);
  }
}

async function quote<T>(params: Record<string, string>): Promise<T> {
  const res = await fetch(`/api/quote?${new URLSearchParams(params)}`);
  const body = await res.json().catch(() => ({}));
  if (res.status === 451) throw new TradeError("blocked", body.error);
  if (res.status === 409) throw new TradeError("closed", body.error);
  if (!res.ok) throw new TradeError("failed", body.error ?? "Could not price this trade.");
  return body as T;
}

function asTradeError(err: unknown): TradeError {
  if (err instanceof TradeError) return err;
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  if (/reject|denied|cancel/i.test(text)) return new TradeError("rejected", text);
  // No ETH left to pay for the transaction itself.
  if (/insufficient funds|exceeds the balance/i.test(text)) return new TradeError("funds", text);
  if (/BelowFloor|CallIsClosed/.test(text)) return new TradeError("closed", text);
  // Nothing on screen says why, so the reason is left where it can be found.
  console.error("trade failed", err);
  return new TradeError("failed", text);
}

export type BuyResult = { hash: Hex; stockOut: bigint; fee: bigint; usdcIn: bigint };

// Trial mode: the same trades, priced off the live market and kept in the
// visitor's browser. Nothing is signed and nothing is sent to a chain.

const NO_HASH: Hex = `0x${"0".repeat(64)}`;
const units = (n: number, decimals: number) => BigInt(Math.round(n * 10 ** decimals));

/** What a token of the stock costs right now, read fresh so a trade is not priced off an old screen. */
async function trialPrice(ticker: string): Promise<number> {
  const res = await fetch("/api/feed");
  const feed = (await res.json().catch(() => null)) as Feed | null;
  const price = res.ok ? feed?.stocks?.find((s) => s.ticker === ticker)?.price : undefined;
  if (!price) throw new TradeError("failed", "Could not price this trade.");
  return price;
}

/**
 * Buys a stock with USDC, either through a creator's call or directly.
 * `onStep` reports "approve" when the wallet is asked to allow the spend,
 * and "buy" when the buy itself is sent.
 */
export async function buyStock(
  config: Config,
  args: { buyer: Address; usd: number; callId?: number; ticker: string; onStep: (step: "approve" | "buy") => void },
): Promise<BuyResult> {
  try {
    if (TRIAL) {
      const cash = getTrial().cash;
      if (cash < args.usd) {
        throw new TradeError("funds", "Not enough trial dollars", {
          have: units(cash, USDC_DECIMALS),
          need: units(args.usd, USDC_DECIMALS),
        });
      }
      args.onStep("buy");
      const price = await trialPrice(args.ticker);
      const { tokens, fee } = trialBuy({ ticker: args.ticker, price, usd: args.usd, callId: args.callId });
      return {
        hash: NO_HASH,
        usdcIn: units(args.usd, USDC_DECIMALS),
        stockOut: units(tokens, STOCK_DECIMALS),
        fee: units(fee, USDC_DECIMALS),
      };
    }

    const params: Record<string, string> = { side: "buy", usd: String(args.usd), buyer: args.buyer };
    if (args.callId) params.call = String(args.callId);
    else params.ticker = args.ticker;
    const q = await quote<BuyQuote>(params);
    const usdcIn = BigInt(q.usdcIn);

    const [balance, allowance] = await Promise.all([
      readContract(config, { address: USDC, abi: erc20Abi, functionName: "balanceOf", args: [args.buyer] }),
      readContract(config, { address: USDC, abi: erc20Abi, functionName: "allowance", args: [args.buyer, STOCKUP] }),
    ]);
    if (balance < usdcIn) throw new TradeError("funds", "Not enough USDC", { have: balance, need: usdcIn });

    if (allowance < usdcIn) {
      args.onStep("approve");
      const approval = await writeContract(config, {
        address: USDC,
        abi: erc20Abi,
        functionName: "approve",
        args: [STOCKUP, usdcIn],
        dataSuffix,
      });
      await waitForTransactionReceipt(config, { hash: approval });
    }

    args.onStep("buy");
    const minOut = BigInt(q.minStockOut);
    const hash = args.callId
      ? await writeContract(config, {
          address: STOCKUP,
          abi: stockUpAbi,
          functionName: "buy",
          args: [BigInt(args.callId), usdcIn, minOut, q.route],
          dataSuffix,
        })
      : await writeContract(config, {
          address: STOCKUP,
          abi: stockUpAbi,
          functionName: "buyDirect",
          args: [tokenOf(args.ticker)!, usdcIn, minOut, q.route],
          dataSuffix,
        });

    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new TradeError("failed", "The buy reverted");

    const [bought] = parseEventLogs({ abi: stockUpAbi, eventName: "Bought", logs: receipt.logs });
    return {
      hash,
      usdcIn,
      stockOut: bought?.args.stockOut ?? BigInt(q.estStockOut),
      fee: bought?.args.fee ?? BigInt(q.fee),
    };
  } catch (err) {
    throw asTradeError(err);
  }
}

/**
 * Collects the card for a call the wallet bought through (or posted): a
 * collectible on PopChingCards, minted to the wallet. Returns its edition,
 * the order the wallet collected in.
 */
export async function collectCard(config: Config, callId: number): Promise<{ hash: Hex; edition: number }> {
  try {
    if (!CARDS) throw new TradeError("failed", "Cards are not on this network yet.");
    const hash = await writeContract(config, {
      address: CARDS,
      abi: cardsAbi,
      functionName: "collect",
      args: [BigInt(callId)],
      dataSuffix,
    });
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new TradeError("failed", "Collecting the card reverted");
    const [event] = parseEventLogs({ abi: cardsAbi, eventName: "Collected", logs: receipt.logs });
    return { hash, edition: event?.args.edition ?? 0 };
  } catch (err) {
    throw asTradeError(err);
  }
}

/** Sells stock back to USDC from the seller's own wallet. No fee. */
export async function sellStock(
  config: Config,
  args: { seller: Address; ticker: string; amount: bigint; shares: string },
): Promise<{ hash: Hex; usdcOut: bigint }> {
  try {
    if (TRIAL) {
      const price = await trialPrice(args.ticker);
      return { hash: NO_HASH, usdcOut: units(trialSell({ ticker: args.ticker, price }), USDC_DECIMALS) };
    }

    const token = tokenOf(args.ticker)!;
    const q = await quote<SellQuote>({ side: "sell", ticker: args.ticker, shares: args.shares, seller: args.seller });
    // The wallet approves the stock to this address: only ever the known router.
    if (q.router.toLowerCase() !== ROUTER.toLowerCase()) throw new TradeError("failed", "Unexpected swap router");

    const allowance = await readContract(config, {
      address: token,
      abi: erc20Abi,
      functionName: "allowance",
      args: [args.seller, q.router],
    });
    if (allowance < args.amount) {
      const approval = await writeContract(config, {
        address: token,
        abi: erc20Abi,
        functionName: "approve",
        args: [q.router, args.amount],
        dataSuffix,
      });
      await waitForTransactionReceipt(config, { hash: approval });
    }

    // Only append the ERC-8021 suffix to router calldata if the router accepts trailing bytes.
    let data = q.route;
    if (dataSuffix) {
      const tagged = `${q.route}${dataSuffix.slice(2)}` as Hex;
      const acceptsSuffix = await estimateGas(config, { account: args.seller, to: q.router, data: tagged })
        .then(() => true)
        .catch(() => false);
      if (acceptsSuffix) data = tagged;
    }
    const hash = await sendTransaction(config, { to: q.router, data });
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new TradeError("failed", "The sale reverted");

    const transfers = parseEventLogs({
      abi: erc20Abi,
      eventName: "Transfer",
      logs: receipt.logs.filter((l) => l.address.toLowerCase() === USDC.toLowerCase()),
    });
    const received = transfers
      .filter((l) => l.args.to.toLowerCase() === args.seller.toLowerCase())
      .reduce((sum, l) => sum + l.args.value, 0n);
    return { hash, usdcOut: received > 0n ? received : BigInt(q.estUsdcOut) };
  } catch (err) {
    throw asTradeError(err);
  }
}

/** Permanently closes a call whose creator has dropped below the holding floor. */
export async function closeCall(config: Config, callId: number): Promise<Hex> {
  try {
    const hash = await writeContract(config, {
      address: STOCKUP,
      abi: stockUpAbi,
      functionName: "close",
      args: [BigInt(callId)],
      dataSuffix,
    });
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new TradeError("failed", "Closing the call reverted");
    return hash;
  } catch (err) {
    throw asTradeError(err);
  }
}

const NO_VIDEO: Hex = `0x${"0".repeat(64)}`;

const HOSTED_VIDEOS = process.env.NEXT_PUBLIC_VIDEO_STORE === "blob";

/**
 * Stores a creator's video with the site and returns its hash, which is what
 * the call then carries on chain.
 */
export async function uploadVideo(file: Blob): Promise<Hex> {
  try {
    return HOSTED_VIDEOS ? await uploadToStore(file) : await uploadWhole(file);
  } catch (err) {
    if (err instanceof TradeError) throw err;
    throw new TradeError("upload", "The video could not be stored. Try again in a moment.");
  }
}

/** One machine: the site takes the whole file and hashes it itself. */
async function uploadWhole(file: Blob): Promise<Hex> {
  const res = await fetch("/api/video", {
    method: "POST",
    headers: { "content-type": file.type || "application/octet-stream" },
    body: file,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.hash) throw new TradeError("upload", body.error ?? "The video could not be stored.");
  return body.hash as Hex;
}

/**
 * A hosted site: the browser hashes the file, sends it straight to storage
 * under that hash, and the site then checks that the two match.
 */
async function uploadToStore(file: Blob): Promise<Hex> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
  const webm = bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  const ext = webm ? "webm" : "mp4";

  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  const pathname = `incoming/${hex}-${nonce}.${ext}`;

  const { upload } = await import("@vercel/blob/client");
  await upload(pathname, file, {
    access: "public",
    handleUploadUrl: "/api/video/upload",
    contentType: `video/${ext}`,
    multipart: file.size > 8 * 1024 * 1024,
  });

  const res = await fetch("/api/video/confirm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hash: `0x${hex}`, pathname }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.hash) throw new TradeError("upload", body.error ?? "The video could not be stored.");
  return body.hash as Hex;
}

/** Posts a call for a stock the wallet holds. Returns the new call's id. */
export async function postCall(
  config: Config,
  args: { ticker: string; video: Hex | null; line: string },
): Promise<{ hash: Hex; callId: number }> {
  try {
    const hash = await writeContract(config, {
      address: STOCKUP,
      abi: stockUpAbi,
      functionName: "postCall",
      args: [tokenOf(args.ticker)!, args.video ?? NO_VIDEO, args.line],
      dataSuffix,
    });
    const receipt = await waitForTransactionReceipt(config, { hash });
    if (receipt.status !== "success") throw new TradeError("failed", "The call reverted");
    const [posted] = parseEventLogs({ abi: stockUpAbi, eventName: "CallPosted", logs: receipt.logs });
    return { hash, callId: Number(posted.args.callId) };
  } catch (err) {
    throw asTradeError(err);
  }
}
