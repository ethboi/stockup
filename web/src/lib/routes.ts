import "server-only";
import { encodeFunctionData, parseUnits, type Address, type Hex } from "viem";
import { mockRouterAbi } from "@/chain/abi";
import { IS_PRETEND, ROUTER, STOCKUP, STOCK_DECIMALS, USDC, USDC_DECIMALS, tokenOf } from "./chain";
import { getQuotes } from "./market";
import { stockByTicker } from "./stocks";

/**
 * Builds the swap calldata a buy or a sell needs.
 *
 * On Base the route comes from KyberSwap. On the test chains a mock router
 * stands in for it, filled at the live market price.
 */

const KYBER = "https://aggregator-api.kyberswap.com/base/api/v1";
const SLIPPAGE_BPS = 100n; // a trade fails rather than fill more than 1% worse than quoted
export const FEE_BPS = 100n;
// A route that pays more than 10% less than the market price is refused: the
// trade's minimum comes from the route itself, so a wrong or tampered answer
// from the router's API would otherwise set its own floor.
const MAX_SHORTFALL = 0.1;

/** A refusal whose message is fit to show a visitor. Anything else is not. */
export class QuoteError extends Error {}

type Built = { route: Hex; amountOut: bigint; router: Address };

/** Both buys and sells only ever go to the router the contract was set up with. */
function checkRouter(built: Built) {
  if (built.router.toLowerCase() !== ROUTER.toLowerCase()) {
    console.error("swap API answered with an unexpected router", built.router);
    throw new QuoteError("This trade cannot be priced right now.");
  }
}

function checkFair(got: bigint, decimals: number, expected: number) {
  if (Number(got) / 10 ** decimals < expected * (1 - MAX_SHORTFALL)) {
    throw new QuoteError("The price moved too far to trade right now. Try again in a moment.");
  }
}

const KYBER_TIMEOUT_MS = 10_000;

async function kyber(tokenIn: Address, tokenOut: Address, amountIn: bigint, sender: Address, recipient: Address) {
  const headers = { "x-client-id": process.env.KYBER_CLIENT_ID ?? "stockup", "content-type": "application/json" };
  const q = new URLSearchParams({ tokenIn, tokenOut, amountIn: amountIn.toString() });

  const quoteRes = await fetch(`${KYBER}/routes?${q}`, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(KYBER_TIMEOUT_MS),
  });
  if (!quoteRes.ok) {
    console.error("swap route HTTP error", quoteRes.status);
    throw new QuoteError("Could not price this trade right now. Try again in a moment.");
  }
  const quote = await quoteRes.json();
  if (quote.code !== 0) {
    console.error("swap route refused", quote.message);
    throw new QuoteError("No route for this trade right now. Try a different amount.");
  }

  const builtRes = await fetch(`${KYBER}/route/build`, {
    method: "POST",
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(KYBER_TIMEOUT_MS),
    body: JSON.stringify({
      routeSummary: quote.data.routeSummary,
      sender,
      recipient,
      slippageTolerance: Number(SLIPPAGE_BPS),
    }),
  });
  if (!builtRes.ok) {
    console.error("swap build HTTP error", builtRes.status);
    throw new QuoteError("This trade cannot be priced right now.");
  }
  const built = await builtRes.json();
  if (built.code !== 0) {
    console.error("swap build refused", built.message);
    throw new QuoteError("This trade cannot be priced right now.");
  }

  return {
    route: built.data.data as Hex,
    amountOut: BigInt(built.data.amountOut),
    router: built.data.routerAddress as Address,
  } satisfies Built;
}

function mock(tokenIn: Address, tokenOut: Address, amountIn: bigint, amountOut: bigint, to: Address): Built {
  return {
    route: encodeFunctionData({
      abi: mockRouterAbi,
      functionName: "swap",
      args: [tokenIn, tokenOut, amountIn, amountOut, to],
    }),
    amountOut,
    router: ROUTER,
  };
}

async function priceOf(ticker: string): Promise<number> {
  const quote = (await getQuotes()).get(ticker);
  if (!quote) throw new QuoteError(`No price for ${ticker} right now.`);
  return quote.price;
}

const withSlippage = (amount: bigint) => (amount * (10_000n - SLIPPAGE_BPS)) / 10_000n;

/**
 * A buy of `usdcIn` (6-decimal units) of a stock, delivered to `buyer`.
 * With `viaCall` the creator fee comes off before the swap.
 */
export async function quoteBuy(ticker: string, usdcIn: bigint, buyer: Address, viaCall: boolean) {
  const stock = stockByTicker(ticker);
  const token = tokenOf(ticker);
  if (!stock || !token) throw new QuoteError("Unknown stock.");

  const fee = viaCall ? (usdcIn * FEE_BPS) / 10_000n : 0n;
  const swapIn = usdcIn - fee;
  const price = await priceOf(ticker);

  let built: Built;
  if (IS_PRETEND) {
    const dollars = Number(swapIn) / 10 ** USDC_DECIMALS;
    const out = parseUnits((dollars / price).toFixed(STOCK_DECIMALS), STOCK_DECIMALS);
    built = mock(USDC, token, swapIn, out, buyer);
  } else {
    // The contract is the one calling the router, so it is the sender.
    built = await kyber(USDC, token, swapIn, STOCKUP, buyer);
    checkRouter(built);
    checkFair(built.amountOut, STOCK_DECIMALS, Number(swapIn) / 10 ** USDC_DECIMALS / price);
  }

  return {
    usdcIn: usdcIn.toString(),
    fee: fee.toString(),
    estStockOut: built.amountOut.toString(),
    minStockOut: withSlippage(built.amountOut).toString(),
    route: built.route,
    price,
  };
}

/** A sale of `stockIn` (8-decimal units) back to USDC, sent by the seller's own wallet. */
export async function quoteSell(ticker: string, stockIn: bigint, seller: Address) {
  const stock = stockByTicker(ticker);
  const token = tokenOf(ticker);
  if (!stock || !token) throw new QuoteError("Unknown stock.");
  const price = await priceOf(ticker);

  let built: Built;
  if (IS_PRETEND) {
    const sharesAmount = Number(stockIn) / 10 ** STOCK_DECIMALS;
    const out = parseUnits((sharesAmount * price).toFixed(USDC_DECIMALS), USDC_DECIMALS);
    built = mock(token, USDC, stockIn, out, seller);
  } else {
    built = await kyber(token, USDC, stockIn, seller, seller);
    // The seller's wallet approves the stock to this address, so it must be
    // the router and nothing else.
    checkRouter(built);
    checkFair(built.amountOut, USDC_DECIMALS, (Number(stockIn) / 10 ** STOCK_DECIMALS) * price);
  }

  return {
    stockIn: stockIn.toString(),
    estUsdcOut: built.amountOut.toString(),
    router: built.router,
    route: built.route,
    price,
  };
}
