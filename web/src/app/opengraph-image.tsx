import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { holoCard, markUri, OG_SIZE } from "@/og/card";
import { siteCard } from "@/og/cards";
import { TAGLINE } from "@/lib/seo";

export const alt = `PopChing: ${TAGLINE.toLowerCase()}`;
export const size = OG_SIZE;
export const contentType = "image/png";

/** What a shared link to the site shows: Maya's example clip as a card on the foil, and the name and line. */
export default async function Image() {
  const still = await readFile(join(process.cwd(), "public/og/hood.jpg"));
  return holoCard(siteCard(await markUri(), `data:image/jpeg;base64,${still.toString("base64")}`), {
    "cache-control": "public, max-age=86400, s-maxage=86400",
  });
}
