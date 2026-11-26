import { connection } from "next/server";
import { getStocks, mayBuy } from "@/lib/feed";
import { getCandles, getQuotes } from "@/lib/market";
import { stockByTicker } from "@/lib/stocks";
import { designCharacter, StudioError, suggestCharacters, VOICES, writeScripts, type Concept, type Numbers } from "@/lib/studio/claude";
import { presenterById } from "@/lib/studio/presenters";
import { checkScript, fiveDayMove, withLinkRule } from "@/lib/studio/scripts";
import { allow, visitorOf } from "@/lib/visitor";

// Drawing a character takes minutes.
export const maxDuration = 800;

const DAY = 86_400_000;
const bad = (error: string, status = 400) => Response.json({ error }, { status });

/**
 * Claude for the studio, paid from the project's API credit:
 *
 *   { kind: "scripts", ticker, presenter }      three scripts for a ready-made presenter
 *   { kind: "scripts", ticker, persona }        three scripts for a presenter made earlier
 *   { kind: "suggest", style, avoid? }           five characters to pick from, in an art style
 *   { kind: "character", ticker, style, concept } the picked character drawn, with scripts
 */
export async function POST(request: Request) {
  await connection();
  if (!mayBuy(request.headers)) return bad("Posting is not available where you are.", 451);

  const body = (await request.json().catch(() => null)) as {
    kind?: string;
    ticker?: string;
    presenter?: string;
    persona?: string;
    style?: string;
    avoid?: string[];
    idea?: string;
    concept?: Concept;
  } | null;
  if (!body) return bad("Unknown request.");
  const who = visitorOf(request.headers);

  try {
    if (body.kind === "suggest") {
      if (!allow("studio-suggest", who, 12, DAY)) return bad("That's a lot of suggestions for one day. Pick one of these.", 429);
      const avoid = Array.isArray(body.avoid) ? body.avoid.filter((a) => typeof a === "string").map((a) => a.slice(0, 40)) : [];
      const idea = typeof body.idea === "string" ? body.idea.replace(/\s+/g, " ").trim().slice(0, 300) : "";
      return Response.json({ characters: await suggestCharacters(body.style ?? "", avoid, idea) });
    }
  } catch (err) {
    if (err instanceof StudioError) return bad(err.message, err.status);
    console.error("studio failed", err);
    return bad("Claude did not answer. Try again in a moment.", 502);
  }

  const stock = stockByTicker(body.ticker ?? "");
  if (!stock) return bad("Unknown stock.");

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
      const c = body.concept;
      const text = (v: unknown, max: number) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
      if (!c || !text(c.name, 40) || !text(c.hook, 300) || !text(c.look, 600) || !text(c.persona, 600) || !(c.voice in VOICES)) {
        return bad("Pick a character first.");
      }
      if (!allow("studio-characters", who, 3, DAY)) return bad("You've drawn three presenters today. Use one of those, or come back tomorrow.", 429);
      const character = await designCharacter(c, body.style ?? "", await numbers());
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
