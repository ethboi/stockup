/**
 * Renders the stand-in creator videos in ../ from clip.html.
 *
 * These are placeholders for the local test chain, so the feed has something
 * to play before any creator has posted. They are not footage of anyone.
 *
 * Needs ffmpeg on the path and a copy of playwright-core with its Chromium:
 *
 *   PLAYWRIGHT=/path/to/node_modules/playwright-core node render.cjs
 */
const { spawn } = require("node:child_process");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright-core");

const FPS = 30;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  await page.goto("file://" + path.join(__dirname, "clip.html"));
  await page.evaluate(() => document.fonts.load('900 84px "Noto Sans CJK JP"'));

  const names = await page.evaluate(() => window.clipNames);
  const seconds = await page.evaluate(() => window.clipSeconds);

  for (let i = 0; i < names.length; i++) {
    const out = path.join(__dirname, "..", `${names[i]}.mp4`);
    const ffmpeg = spawn(
      "ffmpeg",
      ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-crf", "27", "-preset", "slow",
        "-movflags", "+faststart", "-an", out],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = new Promise((resolve, reject) => ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error("ffmpeg " + code)))));

    for (let f = 0; f < seconds * FPS; f++) {
      const url = await page.evaluate(([clip, t]) => window.frame(clip, t), [i, f / FPS]);
      const jpeg = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
      if (!ffmpeg.stdin.write(jpeg)) await new Promise((r) => ffmpeg.stdin.once("drain", r));
    }
    ffmpeg.stdin.end();
    await done;
    console.log("wrote", out);
  }
  await browser.close();
})();
