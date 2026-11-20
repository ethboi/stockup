import { connection } from "next/server";
import { getCandles, getQuotes } from "@/lib/market";
import { stockByTicker } from "@/lib/stocks";

/** Hourly candles for one stock, oldest first: `?ticker=NVDA`. */
export async function GET(request: Request) {
  await connection();
  const stock = stockByTicker(new URL(request.url).searchParams.get("ticker") ?? "");
  if (!stock) return Response.json({ error: "Unknown stock." }, { status: 404 });

  try {
    const quote = (await getQuotes()).get(stock.ticker);
    const candles = quote ? await getCandles(stock, quote.pair) : [];
    return Response.json(
      { candles },
      {
        headers: {
          // The chart moves slowly. Let the CDN answer most requests.
          "cache-control": candles.length
            ? "public, s-maxage=600, stale-while-revalidate=3600"
            : "public, s-maxage=30",
        },
      },
    );
  } catch {
    return Response.json({ candles: [] }, { headers: { "cache-control": "public, s-maxage=30" } });
  }
}
