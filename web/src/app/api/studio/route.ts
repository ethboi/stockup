import { connection } from "next/server";
import { getStocks, mayBuy } from "@/lib/feed";
import { getCandles, getQuotes } from "@/lib/market";
import { stockByTicker } from "@/lib/stocks";
import { designCharacter, StudioError, writeScripts, type Numbers } from "@/lib/studio/claude";
import { presenterById } from "@/lib/studio/presenters";
import { checkScript, fiveDayMove, withLinkRule } from "@/lib/studio/scripts";
import { allow, visitorOf } from "@/lib/visitor";

// Drawing a character can take a minute.
export const maxDuration = 300;

const DAY = 86_400_000;
const bad = (error: string, status = 400) => Response.json({ error }, { status });

/**
 * Claude for the studio, paid from the project's API credit:
 *
 *   { kind: "scripts", ticker, presenter }      three scripts for a ready-made presenter
 *   { kind: "scripts", ticker, persona }        three scripts for a presenter made earlier
 *   { kind: "character", ticker, description }  a new cartoon presenter, with scripts
 */
export async function POST(request: Request) {
  await connection();
  if (!mayBuy(request.headers)) return bad("Posting is not available where you are.", 451);

  const body = (await request.json().catch(() => null)) as {
    kind?: string;
    ticker?: string;
    presenter?: string;
    persona?: string;
    description?: string;
  } | null;
  const stock = stockByTicker(body?.ticker ?? "");
  if (!body || !stock) return bad("Unknown stock.");

  const who = visitorOf(request.headers);
  const numbers = async (): Promise<Numbers> => {
    const view = (await getStocks()).find((s) => s.ticker === stock.ticker);
    if (!view) throw new StudioError("No price for this stock right now.", 503);
    const quote = (await getQuotes()).get(stock.ticker);
    const candles = quote ? await getCandles(stock, quote.pair).catch(() => []) : [];
    return {
      ticker: view.ticker,
      name: view.name,
      price: view.price / (view.multiplier || 1),
      change: view.change,
      fiveDay: fiveDayMove(candles),
    };
  };

  try {
    if (body.kind === "scripts") {
      const persona = body.presenter
        ? (() => {
            const p = presenterById(body.presenter);
            return p ? `${p.name}: ${p.blurb}. ${p.persona}` : null;
          })()
        : (body.persona ?? "").slice(0, 600) || null;
      if (!persona) return bad("Unknown presenter.");
      if (!allow("studio-scripts", who, 15, DAY)) return bad("That's a lot of scripts for one day. Try the ideas below.", 429);
      const scripts = (await writeScripts(persona, await numbers())).map(withLinkRule).filter((s) => !checkScript(s));
      if (scripts.length === 0) throw new StudioError("No usable scripts came back. Try again.");
      return Response.json({ scripts });
    }

    if (body.kind === "character") {
      const description = (body.description ?? "").replace(/\s+/g, " ").trim();
      if (description.length < 8) return bad("Describe your presenter in a few more words.");
      if (description.length > 400) return bad("Keep the description under 400 characters.");
      if (!allow("studio-characters", who, 4, DAY)) return bad("You've made four presenters today. Use one of those, or come back tomorrow.", 429);
      const character = await designCharacter(description, await numbers());
      character.scripts = character.scripts.map(withLinkRule).filter((s) => !checkScript(s));
      return Response.json({ character });
    }

    return bad("Unknown request.");
  } catch (err) {
    if (err instanceof StudioError) return bad(err.message, err.status);
    console.error("studio failed", err);
    return bad("Claude did not answer. Try again in a moment.", 502);
  }
}
