import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { connection } from "next/server";
import { findVideo } from "@/lib/videos";

/**
 * Plays a stored video. Browsers ask for a video in pieces, and Safari will
 * not play one at all unless the server can answer for a byte range.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/video/[hash]">) {
  await connection();
  const { hash } = await ctx.params;
  const video = await findVideo(hash);
  // Kept briefly, so asking again and again for a missing video does not read
  // the store each time; short, because a just-confirmed clip must show soon.
  if (!video) return new Response("No such video.", { status: 404, headers: { "cache-control": "public, s-maxage=10" } });

  // A hosted site keeps videos in a store that serves them itself.
  if ("url" in video) {
    return new Response(null, {
      status: 307,
      headers: { location: video.url, "cache-control": "public, max-age=3600, s-maxage=86400" },
    });
  }

  const headers: Record<string, string> = {
    "content-type": video.type,
    "accept-ranges": "bytes",
    // The address is the file's own hash, so what it returns never changes.
    "cache-control": "public, max-age=31536000, immutable",
  };

  const range = request.headers.get("range");
  if (!range) {
    const body = Readable.toWeb(createReadStream(video.file)) as ReadableStream;
    return new Response(body, { headers: { ...headers, "content-length": String(video.size) } });
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = 0;
  let end = video.size - 1;
  if (match && match[1] === "" && match[2] !== "") {
    start = Math.max(0, video.size - Number(match[2])); // the last N bytes
  } else if (match && match[1] !== "") {
    start = Number(match[1]);
    if (match[2] !== "") end = Math.min(end, Number(match[2]));
  }
  if (!match || (match[1] === "" && match[2] === "") || start > end || start >= video.size) {
    return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${video.size}` } });
  }

  const body = Readable.toWeb(createReadStream(video.file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: 206,
    headers: {
      ...headers,
      "content-range": `bytes ${start}-${end}/${video.size}`,
      "content-length": String(end - start + 1),
    },
  });
}
