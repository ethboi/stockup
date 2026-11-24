// One still from each example clip in web/samples, for the picture a shared
// link to that clip shows (src/og). Written to public/og/<clip>.jpg.
//
//   node scripts/sample-stills.mjs       (needs ffmpeg; run by `pnpm samples`)
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(web, "samples");
const to = join(web, "public", "og");
mkdirSync(to, { recursive: true });

// 2.5 seconds in: past the first frame, where the face is often mid-blink, and
// before most of them look away.
const AT = process.env.AT || "2.5";
// Clips where 2.5 seconds lands on a blink, with a time checked by eye.
const PICK = { "kenji-nvda": "1.5" };

for (const name of readdirSync(from).filter((f) => f.endsWith(".mp4")).sort()) {
  const id = name.replace(/\.mp4$/, "");
  const out = join(to, `${id}.jpg`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", process.env.AT ? AT : PICK[id] || AT, "-i", join(from, name), "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", out]);
  console.log(out);
}
