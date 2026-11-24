import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { TRIAL } from "@/lib/chain";
import { mayBuy } from "@/lib/feed";
import { HOSTED, INCOMING, MAX_VIDEO_BYTES } from "@/lib/videos";
import { allow, visitorOf } from "@/lib/visitor";

/**
 * Lets a browser send one video straight to storage, under the name of its
 * own hash and no other. What it sends is not playable from there: the site
 * checks it first (see /api/video/confirm).
 */
export async function POST(request: Request) {
  // In trial mode a clip stays in the visitor's browser: nothing is stored here.
  if (!HOSTED || TRIAL) return new Response("Not found.", { status: 404 });
  if (!mayBuy(request.headers)) return Response.json({ error: "Posting is not available where you are." }, { status: 451 });
  // Far more than a creator posting clips needs, few enough that the store
  // cannot be used to hold someone's files.
  if (!allow("video-upload", visitorOf(request.headers), 12, 3_600_000)) {
    return Response.json({ error: "That is a lot of uploads for one hour. Try again later." }, { status: 429 });
  }

  try {
    const body = (await request.json()) as HandleUploadBody;
    const answer = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!INCOMING.test(pathname)) throw new Error("Not a video upload.");
        return {
          allowedContentTypes: ["video/mp4", "video/webm"],
          maximumSizeInBytes: MAX_VIDEO_BYTES,
          addRandomSuffix: false,
          // Never overwrite an incoming upload: confirm reads it and copies it
          // to videos/, so immutability closes any race between check and copy.
          allowOverwrite: false,
          // An upload nobody confirms clears itself away.
          ttlDays: 1,
        };
      },
    });
    return Response.json(answer);
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : "The upload was refused." }, { status: 400 });
  }
}
