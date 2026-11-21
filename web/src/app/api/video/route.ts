import { HOSTED, MAX_VIDEO_BYTES, saveVideo } from "@/lib/videos";
import { VIDEO_MESSAGES } from "@/lib/video-messages";

/**
 * Stores a creator's video and answers with its hash. The body is the file
 * itself. The hash is what the creator then posts on chain with their call.
 *
 * This is how a video is stored on one machine. A hosted site takes videos
 * through /api/video/upload and /api/video/confirm instead (see lib/videos).
 */
export async function POST(request: Request) {
  if (HOSTED) return Response.json({ error: "Videos are uploaded another way on this site." }, { status: 404 });

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_VIDEO_BYTES) return Response.json({ error: VIDEO_MESSAGES["too-big"] }, { status: 413 });

  const bytes = new Uint8Array(await request.arrayBuffer());
  const saved = await saveVideo(bytes);
  if (!saved.ok) {
    return Response.json({ error: VIDEO_MESSAGES[saved.error] }, { status: saved.error === "too-big" ? 413 : 400 });
  }
  return Response.json({ hash: saved.hash });
}
