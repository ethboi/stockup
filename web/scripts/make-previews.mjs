// Makes the small silent copies of the example clips that the home page plays
// side by side, and a still frame of each for before they load:
//
//   web/samples/<clip>.mp4  ->  web/public/people/clips/<creator>.mp4 and .webp
//
// Run it again whenever an example clip is rendered again: pnpm previews
// Needs ffmpeg.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const people = JSON.parse(readFileSync(join(web, "samples/people/people.json"), "utf8"));
const out = join(web, "public/people/clips");
mkdirSync(out, { recursive: true });

const ffmpeg = (...args) => execFileSync("ffmpeg", ["-loglevel", "error", "-y", ...args], { stdio: "inherit" });
const SIZE = "scale=360:630:flags=lanczos";

for (const clip of people.clips) {
  const from = join(web, "samples", `${clip.id}.mp4`);
  const to = join(out, clip.by);
  ffmpeg("-i", from, "-an", "-vf", `${SIZE},fps=24`, "-c:v", "libx264", "-crf", "29", "-preset", "slow",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", `${to}.mp4`);
  // The frame the feed also rests on, a little after the start.
  ffmpeg("-ss", "0.6", "-i", from, "-frames:v", "1", "-vf", SIZE, "-c:v", "libwebp", "-quality", "72", `${to}.webp`);
  console.log(`${clip.by}: ${Math.round(statSync(`${to}.mp4`).size / 1024)} KB`);
}
