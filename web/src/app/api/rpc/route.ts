import { IS_LOCAL, RPC_URL } from "@/lib/chain";

/**
 * Passes wallet requests on to the local test chain.
 *
 * The test chain listens on this machine only. Sending the browser through
 * the site means a phone on the same network can use the site too, without
 * the chain itself being opened up. On Base this route does not exist.
 */
export async function POST(request: Request) {
  if (!IS_LOCAL) return new Response("Not found.", { status: 404 });
  try {
    const res = await fetch(RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: await request.text(),
    });
    return new Response(res.body, { status: res.status, headers: { "content-type": "application/json" } });
  } catch {
    return Response.json({ error: "The local test chain is not running." }, { status: 502 });
  }
}
