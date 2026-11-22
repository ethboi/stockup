import { APP, DESCRIPTION, SITE } from "@/lib/seo";
import { STOCKS } from "@/lib/stocks";

/** A plain summary for AI agents and crawlers, built from the app's own stock list. */
export function GET() {
  const lines = [
    "# PopChing",
    "",
    `> ${DESCRIPTION}`,
    "",
    "PopChing is a short-video feed about stocks. A creator posts a clip about a stock they hold; a viewer can buy the stock token on Base from the clip, and the creator earns 1% of that buy. A creator's link stops working once they sell. It was built for Base's Stocks Maxxing hackathon.",
    "",
    "Status: the public site is a test build. Nothing on it is real stock or real money, and the clips shown are examples made with AI; the people in them are not real.",
    "",
    "## Pages",
    "",
    `- [Home page](${SITE}/): what PopChing is and how it works`,
    `- [The app](${APP}/): the feed, one clip per screen`,
    `- A stock: ${APP}/s/<ticker>, for example ${APP}/s/NVDA`,
    "",
    "## Stocks listed",
    "",
    ...STOCKS.map((stock) => `- ${stock.ticker}: ${stock.name}`),
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
