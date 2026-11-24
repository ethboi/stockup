import { connection } from "next/server";
import { isAddress, parseUnits } from "viem";
import { stockUpAbi } from "@/chain/abi";
import { STOCKUP, STOCK_DECIMALS, USDC_DECIMALS, tickerOf } from "@/lib/chain";
import { mayBuy, publicClient } from "@/lib/feed";
import { QuoteError, quoteBuy, quoteSell } from "@/lib/routes";

const MAX_BUY_USD = 50;
// The contract refuses buys under one USDC (StockUp.minBuy).
const MIN_BUY_USD = 1;

const bad = (error: string, status = 400) => Response.json({ error }, { status });

/**
 * Prices a trade and returns the swap calldata for it.
 *
 *   ?side=buy&call=12&usd=5&buyer=0x…      buy through a creator's call
 *   ?side=buy&ticker=NVDA&usd=5&buyer=0x…  buy with no creator and no fee
 *   ?side=sell&ticker=NVDA&shares=0.03&seller=0x…
 */
export async function GET(request: Request) {
  await connection();
  const q = new URL(request.url).searchParams;
  const side = q.get("side");

  try {
    if (side === "buy") {
      if (!mayBuy(request.headers)) return bad("Buying is not available where you are.", 451);

      const buyer = q.get("buyer") ?? "";
      const usd = Number(q.get("usd"));
      if (!isAddress(buyer)) return bad("Connect a wallet first.");
      if (!(usd >= MIN_BUY_USD) || usd > MAX_BUY_USD) return bad(`Pick an amount from $${MIN_BUY_USD} to $${MAX_BUY_USD}.`);
      const usdcIn = parseUnits(usd.toFixed(USDC_DECIMALS), USDC_DECIMALS);

      const callId = q.get("call");
      if (callId) {
        if (!/^\d+$/.test(callId) || BigInt(callId) === 0n) return bad("Unknown call.", 400);
        const id = BigInt(callId);
        const result = await Promise.all([
          publicClient.readContract({ address: STOCKUP, abi: stockUpAbi, functionName: "getCall", args: [id] }),
          publicClient.readContract({ address: STOCKUP, abi: stockUpAbi, functionName: "isOpen", args: [id] }),
        ]).catch((err) => {
          if (/NoSuchCall/.test(String(err))) return null;
          throw err;
        });
        if (!result) return bad("Unknown call.", 404);
        const [call, open] = result;
        if (!open) return bad("This creator has sold, so the link is closed.", 409);
        const ticker = tickerOf(call.stock);
        if (!ticker) return bad("This stock is not listed.", 409);
        return Response.json(await quoteBuy(ticker, usdcIn, buyer, true));
      }

      const ticker = q.get("ticker") ?? "";
      return Response.json(await quoteBuy(ticker, usdcIn, buyer, false));
    }

    if (side === "sell") {
      const seller = q.get("seller") ?? "";
      const shares = q.get("shares") ?? "";
      if (!isAddress(seller)) return bad("Connect a wallet first.");
      if (!/^\d+(\.\d{1,8})?$/.test(shares) || Number(shares) <= 0) return bad("Enter how much to sell.");
      return Response.json(
        await quoteSell(q.get("ticker") ?? "", parseUnits(shares, STOCK_DECIMALS), seller),
      );
    }

    return bad("Unknown side.");
  } catch (err) {
    console.error("quote failed", err);
    // Other errors can carry internal detail, such as the chain address in use.
    return bad(err instanceof QuoteError ? err.message : "Could not price this trade. Try again in a moment.", 502);
  }
}
