import { connection } from "next/server";
import { holoCard } from "@/og/card";
import { clipCard } from "@/og/cards";

/** A card's picture: the clip's share card, with the button saying what it is. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const card = await clipCard(Number(id)).catch(() => null);
  if (!card) return new Response("No such card.", { status: 404 });
  return holoCard({ ...card, button: "A PopChing card" }, { "cache-control": "public, max-age=300, s-maxage=300" });
}
