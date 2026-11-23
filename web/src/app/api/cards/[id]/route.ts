import { connection } from "next/server";
import { getCalls, getStocks } from "@/lib/feed";
import { nameOf, isExample } from "@/lib/names";
import { APP } from "@/lib/seo";

/**
 * A card's metadata (ERC-1155), which wallets and marketplaces read from
 * PopChingCards.uri(id): the creator, the stock and what they said, with the
 * card's picture beside it.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const call = (await getCalls(await getStocks()).catch(() => [])).find((c) => c.id === Number(id));
  if (!call) return Response.json({ error: "No such card." }, { status: 404 });

  const name = nameOf(call.creator);
  const posted = new Date(call.postedAt * 1000).toISOString().slice(0, 10);
  return Response.json(
    {
      name: `${name} on ${call.ticker}`,
      description: `“${call.line}” ${name} posted this clip on PopChing on ${posted} while holding ${call.ticker}. Collected by the wallets that bought ${call.ticker} through it, and by the creator.${isExample(call.creator) ? " An example clip, made with AI." : ""}`,
      image: `${APP}/api/cards/${call.id}/image`,
      external_url: `${APP}/c/${call.id}`,
      attributes: [
        { trait_type: "Creator", value: name },
        { trait_type: "Stock", value: call.ticker },
        { trait_type: "Posted", value: posted },
        { trait_type: "Link", value: call.open ? "Open" : "Closed" },
      ],
    },
    { headers: { "cache-control": "public, max-age=300, s-maxage=300" } },
  );
}
