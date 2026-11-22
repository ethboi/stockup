import { TRIAL } from "@/lib/chain";
import { acceptUpload, HOSTED } from "@/lib/videos";
import { VIDEO_MESSAGES } from "@/lib/video-messages";

/**
 * Checks a video the browser has just uploaded: its bytes must match the
 * hash it was sent under and it must really be a video. Only then can it be
 * played, and only then is its hash worth posting on chain.
 */
export async function POST(request: Request) {
  // In trial mode a clip stays in the visitor's browser: nothing is stored here.
  if (!HOSTED || TRIAL) return new Response("Not found.", { status: 404 });

  const body = (await request.json().catch(() => null)) as { hash?: string } | null;
  try {
    const saved = await acceptUpload(body?.hash ?? "");
    if (!saved.ok) {
      return Response.json({ error: VIDEO_MESSAGES[saved.error] }, { status: saved.error === "too-big" ? 413 : 400 });
    }
    return Response.json({ hash: saved.hash });
  } catch (err) {
    console.error("video check failed", err);
    return Response.json({ error: "The video could not be stored. Try again in a moment." }, { status: 502 });
  }
}
