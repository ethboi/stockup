import "server-only";
import { createHash } from "node:crypto";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Where creators' videos are kept.
 *
 * A video is stored under the SHA-256 of its bytes, and that hash is what a
 * call carries on chain. So the file behind a call can never be swapped for
 * another: a different file has a different hash, and no call points at it.
 *
 * This keeps files on the local disk, which is right for a local chain. A
 * hosted site needs an object store behind the same two functions.
 */
const DIR = process.env.VIDEO_DIR ?? path.join(process.cwd(), ".data", "videos");

export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

const TYPES = { mp4: "video/mp4", webm: "video/webm" } as const;
type Ext = keyof typeof TYPES;

/** Tells an MP4 or QuickTime file from a WebM one by its first bytes. */
function sniff(bytes: Uint8Array): Ext | null {
  if (bytes.length < 12) return null;
  const at = (i: number) => String.fromCharCode(bytes[i]);
  if (at(4) + at(5) + at(6) + at(7) === "ftyp") return "mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";
  return null;
}

export type SaveResult = { ok: true; hash: `0x${string}` } | { ok: false; error: "empty" | "too-big" | "not-video" };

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

export type StoredVideo = { file: string; type: string; size: number };

export async function findVideo(hash: string): Promise<StoredVideo | null> {
  const hex = hash.toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{64}$/.test(hex)) return null;
  for (const ext of Object.keys(TYPES) as Ext[]) {
    const file = path.join(DIR, `${hex}.${ext}`);
    try {
      const info = await stat(file);
      return { file, type: TYPES[ext], size: info.size };
    } catch {}
  }
  return null;
}
