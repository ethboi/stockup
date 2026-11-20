import { MAX_VIDEO_BYTES, saveVideo } from "@/lib/videos";

const MESSAGES = {
  empty: "No video was sent.",
  "too-big": "That video is too big. The limit is 40 MB.",
  "not-video": "That file is not an MP4, MOV or WebM video.",
} as const;

/**
 * Stores a creator's video and answers with its hash. The body is the file
 * itself. The hash is what the creator then posts on chain with their call.
 */
export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_VIDEO_BYTES) return Response.json({ error: MESSAGES["too-big"] }, { status: 413 });

  const bytes = new Uint8Array(await request.arrayBuffer());
  const saved = await saveVideo(bytes);
  if (!saved.ok) {
    return Response.json({ error: MESSAGES[saved.error] }, { status: saved.error === "too-big" ? 413 : 400 });
  }
  return Response.json({ hash: saved.hash });
}
