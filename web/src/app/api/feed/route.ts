import { connection } from "next/server";
import { getFeed } from "@/lib/feed";

/** Every listed stock with its live price and chart, and every call. */
export async function GET(request: Request) {
  await connection();
  try {
    return Response.json(await getFeed(request.headers));
  } catch (err) {
    console.error("feed failed", err);
    return Response.json({ error: "The market feed is not answering. Try again in a moment." }, { status: 503 });
  }
}
