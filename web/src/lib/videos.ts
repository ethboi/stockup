import "server-only";
import { createHash } from "node:crypto";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { copy, del, head } from "@vercel/blob";

/**
 * Where creators' videos are kept.
 *
 * A video is stored under the SHA-256 of its bytes, and that hash is what a
 * call carries on chain. So the file behind a call can never be swapped for
 * another: a different file has a different hash, and no call points at it.
 *
 * On one machine the files sit on disk. A hosted site has no disk of its own
 * and cannot take a whole video in one request, so with
 * NEXT_PUBLIC_VIDEO_STORE=blob the browser sends the file straight to Vercel
 * Blob under `incoming/`, and the site then reads it back, checks that its
 * bytes match the hash it was sent under, and only then moves it to
 * `videos/`, the one place clips are played from.
 */
export const HOSTED = process.env.NEXT_PUBLIC_VIDEO_STORE === "blob";

const DIR = process.env.VIDEO_DIR ?? path.join(process.cwd(), ".data", "videos");

export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

const TYPES = { mp4: "video/mp4", webm: "video/webm" } as const;
type Ext = keyof typeof TYPES;
const EXTS = Object.keys(TYPES) as Ext[];

/** Tells an MP4 or QuickTime file from a WebM one by its first bytes. */
function sniff(bytes: Uint8Array): Ext | null {
  if (bytes.length < 12) return null;
  const at = (i: number) => String.fromCharCode(bytes[i]);
  if (at(4) + at(5) + at(6) + at(7) === "ftyp") return "mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  return null;
}

const hexOf = (hash: string): string | null => {
  const hex = hash.toLowerCase().replace(/^0x/, "");
  return /^[0-9a-f]{64}$/.test(hex) ? hex : null;
};

type Problem = "empty" | "too-big" | "not-video" | "not-found" | "wrong-hash";
export type SaveResult = { ok: true; hash: `0x${string}` } | { ok: false; error: Problem };

/** Stores a video sent to the site whole. Local disk only. */
export async function saveVideo(bytes: Uint8Array): Promise<SaveResult> {
  if (bytes.length === 0) return { ok: false, error: "empty" };
  if (bytes.length > MAX_VIDEO_BYTES) return { ok: false, error: "too-big" };
  const ext = sniff(bytes);
  if (!ext) return { ok: false, error: "not-video" };

  const hex = createHash("sha256").update(bytes).digest("hex");
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, `${hex}.${ext}`), bytes);
  return { ok: true, hash: `0x${hex}` };
}

/** Where a browser may put a video before it has been checked: hash + random nonce so it cannot be overwritten. */
export const INCOMING = /^incoming\/([0-9a-f]{64})-[0-9a-f]{16}\.(mp4|webm)$/;

async function blobAt(pathname: string) {
  try {
    return await head(pathname);
  } catch {
    return null; // nothing stored under that name
  }
}

/**
 * Checks a video a browser uploaded to `incoming/` and, if its bytes match
 * the hash it was sent under, moves it to where clips are played from.
 */
export async function acceptUpload(hash: string, pathname?: string): Promise<SaveResult> {
  const hex = hexOf(hash);
  if (!hex) return { ok: false, error: "not-found" };

  const match = pathname ? INCOMING.exec(pathname) : null;
  const incomingPath = match && match[1] === hex ? pathname! : null;

  // The same bytes stored already (the hash says so): nothing more to check.
  for (const ext of EXTS) {
    const stored = await blobAt(`videos/${hex}.${ext}`);
    if (!stored) continue;
    if (incomingPath) {
      const incoming = await blobAt(incomingPath);
      if (incoming) await del(incoming.url).catch(() => {});
    }
    found.set(hex, stored.url);
    return { ok: true, hash: `0x${hex}` };
  }

  if (!incomingPath || !match) return { ok: false, error: "not-found" };
  const ext = match[2] as Ext;

  // A file the browser has only just put in the store can take a moment to show.
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 750));
    const incoming = await blobAt(incomingPath);
    if (incoming) return checkIncoming(hex, ext, incoming);
  }
  return { ok: false, error: "not-found" };
}

/** Reads an uploaded file back, checks it, and moves it to where clips play from. */
async function checkIncoming(hex: string, ext: Ext, incoming: { url: string; size: number }): Promise<SaveResult> {
  const reject = async (error: Problem): Promise<SaveResult> => {
    await del(incoming.url).catch(() => {});
    return { ok: false, error };
  };
  if (incoming.size === 0) return reject("empty");
  if (incoming.size > MAX_VIDEO_BYTES) return reject("too-big");

  // A query of its own, so no copy cached from an earlier upload of the same name is read.
  const res = await fetch(`${incoming.url}?check=${Date.now()}`, { cache: "no-store" });
  if (!res.ok || !res.body) return { ok: false, error: "not-found" };
  const digest = createHash("sha256");
  const header = new Uint8Array(12);
  let gotHeader = 0;
  let totalBytes = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    totalBytes += chunk.byteLength;
    if (totalBytes > MAX_VIDEO_BYTES) return reject("too-big");
    if (gotHeader < header.length) {
      const take = Math.min(chunk.byteLength, header.length - gotHeader);
      header.set(chunk.subarray(0, take), gotHeader);
      gotHeader += take;
    }
    digest.update(chunk);
  }
  if (totalBytes === 0) return reject("empty");
  if (gotHeader < header.length || sniff(header) !== ext) return reject("not-video");
  if (digest.digest("hex") !== hex) return reject("wrong-hash");

  const stored = await copy(incoming.url, `videos/${hex}.${ext}`, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true, // the same bytes, if it was there already
    contentType: TYPES[ext],
    cacheControlMaxAge: 365 * 24 * 3600,
  });
  await del(incoming.url).catch(() => {});
  found.set(hex, stored.url);
  return { ok: true, hash: `0x${hex}` };
}

export type StoredVideo = { file: string; type: string; size: number } | { url: string };

// A stored video never moves, so its address is looked up once.
const g = globalThis as unknown as { __popchingVideos?: Map<string, string> };
const found: Map<string, string> = (g.__popchingVideos ??= new Map());

export async function findVideo(hash: string): Promise<StoredVideo | null> {
  const hex = hexOf(hash);
  if (!hex) return null;

  if (HOSTED) {
    const known = found.get(hex);
    if (known) return { url: known };
    for (const ext of EXTS) {
      const blob = await blobAt(`videos/${hex}.${ext}`);
      if (blob) {
        found.set(hex, blob.url);
        return { url: blob.url };
      }
    }
    return null;
  }

  for (const ext of EXTS) {
    const file = path.join(DIR, `${hex}.${ext}`);
    try {
      const info = await stat(file);
      return { file, type: TYPES[ext], size: info.size };
    } catch {}
  }
  return null;
}
