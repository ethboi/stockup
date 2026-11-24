import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import samples from "@/chain/samples.json";
import { getCalls, getStocks, withPrices } from "@/lib/feed";
import { pct, usd } from "@/lib/format";
import { isExample, nameOf } from "@/lib/names";
import { moveOf, records } from "@/lib/record";
import type { CallView, StockView } from "@/lib/types";
import type { CardProps } from "./card";

/**
 * What each shared link's card says, from the chain and the market. See
 * card.tsx for how it is drawn.
 */

// A card is drawn once for each crawler that asks, so the charts are given
// longer to answer than the feed gives them.
const CHART_WAIT = 6000;

// The example clips' stills (public/og, made by scripts/sample-stills.mjs), by video hash.
const stillByHash = new Map(Object.entries(samples as Record<string, string>).map(([clip, hash]) => [hash, clip]));

// Read from disk and handed over as data: the picture renderer will not fetch
// from the site's own address while developing, and this is quicker anyway.
// next.config.ts ships public/og with the functions that draw the cards.
async function stillOf(call: CallView): Promise<string | undefined> {
  const hash = call.video?.split("/").pop();
  const clip = hash ? stillByHash.get(hash) : undefined;
  if (!clip) return undefined;
  const bytes = await readFile(join(process.cwd(), "public", "og", `${clip}.jpg`)).catch(() => null);
  return bytes ? `data:image/jpeg;base64,${bytes.toString("base64")}` : undefined;
}

// The stock logos ship with the site (src/og/logos, from lib/logos.json), so a
// card never waits on, or loses, a logo fetched from elsewhere.
async function logoOf(ticker: string): Promise<string | undefined> {
  if (!/^[A-Z]{1,6}$/.test(ticker)) return undefined;
  const bytes = await readFile(join(process.cwd(), "src", "og", "logos", `${ticker}.png`)).catch(() => null);
  return bytes ? `data:image/png;base64,${bytes.toString("base64")}` : undefined;
}

const possessive = (name: string) => `${name}’s`;
const toneOf = (move: number) => (move > 0.005 ? "up" : move < -0.005 ? "down" : "flat");

export async function clipCard(id: number): Promise<CardProps | null> {
  const stocks = await getStocks();
  const call = (await getCalls(stocks)).find((c) => c.id === id);
  if (!call) return null;
  const [priced] = await withPrices([call], CHART_WAIT);
  const stock = stocks.find((s) => s.ticker === call.ticker);
  const logo = await logoOf(call.ticker);
  const name = nameOf(call.creator);
  const move = moveOf(priced, stock);

  const multiplier = stock?.multiplier || 1;
  let big: string;
  let under: string;
  let tone: CardProps["tone"] = "flat";
  if (move !== null && priced.calledPrice) {
    big = pct(move);
    tone = toneOf(move);
    under = priced.open
      ? `since ${name} called it at ${usd(priced.calledPrice / multiplier)}`
      : `from ${possessive(name)} call to the sale`;
  } else {
    big = stock ? usd(stock.price / multiplier) : call.ticker;
    under = `${call.ticker} now · called by ${name}`;
  }

  return {
    photo: await stillOf(call),
    logo,
    name,
    badge: call.open ? `Holds $${call.band.toLocaleString("en-US")}+` : "Sold",
    example: isExample(call.creator),
    title: call.ticker,
    big,
    tone,
    under,
    quote: call.line,
    button: call.open ? `Buy $5 through ${possessive(name)} link` : `Watch it on PopChing`,
  };
}

export async function creatorCard(address: string): Promise<CardProps | null> {
  const stocks = await getStocks();
  const theirs = (await getCalls(stocks)).filter((c) => c.creator.toLowerCase() === address.toLowerCase());
  if (theirs.length === 0) return null;
  const priced = await withPrices(theirs, CHART_WAIT);
  const [record] = records(priced, stocks as StockView[]);
  const name = nameOf(theirs[0].creator);
  const latest = theirs[0]; // newest first
  const shown = record.best?.call ?? latest;
  const logo = await logoOf(shown.ticker);
  const calls = theirs.length === 1 ? "1 call" : `${theirs.length} calls`;

  const photo = await stillOf(latest);
  return {
    photo,
    // The headline is the creator's name: a stock logo beside it would read as theirs.
    logo: photo ? undefined : logo,
    name,
    badge: calls,
    example: isExample(latest.creator),
    title: name,
    big: record.average === null ? calls : pct(record.average),
    tone: record.average === null ? "flat" : toneOf(record.average),
    under:
      record.average === null
        ? `on PopChing · ${record.buyers} bought through them`
        : `average since each call · ${record.up} of ${record.counted} up`,
    quote: shown.line,
    button: `See ${possessive(name)} calls`,
  };
}

/**
 * The site's own card, for every link that is not a clip or a creator. It is
 * drawn when the site is built, so its still comes as data, not an address.
 */
export function siteCard(mark: string, still: string): CardProps {
  return {
    photo: still,
    logo: mark,
    name: "Maya",
    badge: "Holds $100+",
    example: true,
    title: "PopChing",
    big: "Watch the clip, buy the stock",
    tone: "flat",
    under: "Short videos about stocks, on Base",
    quote: "Every new trader I know opens this app first.",
    button: "popching.com",
    brand: false,
  };
}

/** The title a shared link to a clip shows: "Maya on HOOD: “Every new trader…”". */
export async function clipTitle(id: number): Promise<string | null> {
  const call = (await getCalls(await getStocks())).find((c) => c.id === id);
  return call ? `${nameOf(call.creator)} on ${call.ticker}: “${call.line}”` : null;
}

/** The title a shared link to a creator shows: "Maya’s calls on PopChing". */
export async function creatorTitle(address: string): Promise<string | null> {
  const call = (await getCalls(await getStocks())).find((c) => c.creator.toLowerCase() === address.toLowerCase());
  return call ? `${possessive(nameOf(call.creator))} calls on PopChing` : null;
}
