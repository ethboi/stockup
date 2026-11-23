import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import { holoCard, markUri, OG_SIZE } from "@/og/card";
import { clipCard, siteCard } from "@/og/cards";

export const alt = "A clip on PopChing, and how the stock has moved since";
export const size = OG_SIZE;
export const contentType = "image/png";

// Crawlers ask once and keep it; five minutes keeps the number close to live.
const FRESH = { "cache-control": "public, max-age=300, s-maxage=300, stale-while-revalidate=3600" };

/** What a shared link to a clip shows: the clip as a card, the stock and how it has moved since the call. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const card = await clipCard(Number(id)).catch((err) => {
    console.error("clip card failed", id, err);
    return null;
  });
  if (card) return holoCard(card, FRESH);
  const still = await readFile(join(process.cwd(), "public/og/hood.jpg"));
  return holoCard(siteCard(await markUri(), `data:image/jpeg;base64,${still.toString("base64")}`), FRESH);
}
