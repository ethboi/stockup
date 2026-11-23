import { connection } from "next/server";
import { getLogos } from "@/lib/market";
import { stockByTicker } from "@/lib/stocks";

const MAX_BYTES = 600_000;

/**
 * A stock's logo: the picture registered for its token on Base, passed
 * through the site so a visitor's browser asks nobody else for it.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/logo/[ticker]">) {
  await connection();
  const { ticker } = await ctx.params;
  const stock = stockByTicker(ticker);
  if (!stock) return new Response("No such stock.", { status: 404 });

  const url = (await getLogos()).get(stock.ticker);
  if (!url) return new Response("No logo.", { status: 404, headers: { "cache-control": "public, max-age=120" } });

  try {
    const res = await fetch(url, { cache: "no-store" });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) throw new Error(`logo source answered ${res.status}`);
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) throw new Error("logo too large");
    return new Response(bytes, {
      headers: { "content-type": type, "cache-control": "public, max-age=86400, s-maxage=604800" },
    });
  } catch (err) {
    console.error("logo failed", stock.ticker, err);
    return new Response("No logo.", { status: 502, headers: { "cache-control": "public, max-age=120" } });
  }
}
