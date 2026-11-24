import { connection } from "next/server";
import { getLogos } from "@/lib/market";
import { stockByTicker } from "@/lib/stocks";

const MAX_BYTES = 600_000;
const PICTURES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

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
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    // Plain pictures only. An SVG can carry script, and served from this
    // site's own address it would run as the site.
    if (!res.ok || !PICTURES.has(type)) throw new Error(`logo source answered ${res.status} ${type}`);
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) throw new Error("logo too large");
    return new Response(bytes, {
      headers: {
        "content-type": type,
        "cache-control": "public, max-age=86400, s-maxage=604800",
        // The policy for logos is set in next.config.ts, which would override one here.
        "x-content-type-options": "nosniff",
      },
    });
  } catch (err) {
    console.error("logo failed", stock.ticker, err);
    return new Response("No logo.", { status: 502, headers: { "cache-control": "public, max-age=120" } });
  }
}
