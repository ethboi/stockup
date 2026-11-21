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

type Built = { route: Hex; amountOut: bigint; router: Address };

async function kyber(tokenIn: Address, tokenOut: Address, amountIn: bigint, sender: Address, recipient: Address) {
  const headers = { "x-client-id": process.env.KYBER_CLIENT_ID ?? "stockup", "content-type": "application/json" };
  const q = new URLSearchParams({ tokenIn, tokenOut, amountIn: amountIn.toString() });

  const quote = await fetch(`${KYBER}/routes?${q}`, { headers, cache: "no-store" }).then((r) => r.json());
  if (quote.code !== 0) throw new Error(quote.message ?? "No route for this swap");

  const built = await fetch(`${KYBER}/route/build`, {
    method: "POST",
    headers,
    cache: "no-store",
    body: JSON.stringify({
      routeSummary: quote.data.routeSummary,
      sender,
      recipient,
      slippageTolerance: Number(SLIPPAGE_BPS),
    }),
  }).then((r) => r.json());
  if (built.code !== 0) throw new Error(built.message ?? "Could not build the swap");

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
  if (!quote) throw new Error(`No price for ${ticker}`);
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
  if (!stock || !token) throw new Error("Unknown stock");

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
    if (built.router.toLowerCase() !== ROUTER.toLowerCase()) throw new Error("Unexpected swap router");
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
  if (!stock || !token) throw new Error("Unknown stock");
  const price = await priceOf(ticker);

  let built: Built;
  if (IS_PRETEND) {
    const sharesAmount = Number(stockIn) / 10 ** STOCK_DECIMALS;
    const out = parseUnits((sharesAmount * price).toFixed(USDC_DECIMALS), USDC_DECIMALS);
    built = mock(token, USDC, stockIn, out, seller);
  } else {
    built = await kyber(token, USDC, stockIn, seller, seller);
  }

  return {
    stockIn: stockIn.toString(),
    estUsdcOut: built.amountOut.toString(),
    router: built.router,
    route: built.route,
    price,
  };
}
