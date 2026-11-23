import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import { holoCard, markUri, OG_SIZE } from "@/og/card";
import { creatorCard, siteCard } from "@/og/cards";

export const alt = "A creator on PopChing, and how their calls have done";
export const size = OG_SIZE;
export const contentType = "image/png";

// Crawlers ask once and keep it; five minutes keeps the number close to live.
const FRESH = { "cache-control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600" };

/** What a shared link to a creator shows: their latest clip as a card, and how their calls have done. */
export default async function Image({ params }: { params: Promise<{ address: string }> }) {
  await connection();
  const { address } = await params;
  const card = await creatorCard(address).catch((err) => {
    console.error("creator card failed", address, err);
    return null;
  });
  if (card) return holoCard(card, FRESH);
  const still = await readFile(join(process.cwd(), "public/og/hood.jpg"));
  return holoCard(siteCard(await markUri(), `data:image/jpeg;base64,${still.toString("base64")}`), FRESH);
}
