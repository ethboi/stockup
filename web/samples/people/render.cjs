/**
 * Renders a picture clip for each example creator into ../<id>.mp4.
 *
 * These stand in until the creators' talking videos are made (see
 * people.json for those prompts). Each is the creator's selfie with a slow
 * push-in and their words as captions. The people are invented and the
 * pictures are made with AI.
 *
 * Needs ffmpeg on the path and a copy of playwright-core with its Chromium:
 *
 *   PLAYWRIGHT=/path/to/node_modules/playwright-core node render.cjs
 */
const { spawn } = require("node:child_process");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright-core");
const { clips } = require("./people.json");

const FPS = 30;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
  await page.goto("file://" + path.join(__dirname, "clip.html"));
  const picture = (who) =>
    "data:image/jpeg;base64," + readFileSync(path.join(__dirname, "pictures", `${who}-selfie.jpg`)).toString("base64");
  await page.evaluate(
    (list) => window.load(list),
    clips.map(({ id, by, seconds, spoken }) => ({ id, by, seconds, spoken, picture: picture(by) })),
  );

  for (let i = 0; i < clips.length; i++) {
    const out = path.join(__dirname, "..", `${clips[i].id}.mp4`);
    const ffmpeg = spawn(
      "ffmpeg",
      ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-crf", "25", "-preset", "slow",
        "-movflags", "+faststart", "-an", out],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = new Promise((resolve, reject) => ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error("ffmpeg " + code)))));
    for (let f = 0; f < clips[i].seconds * FPS; f++) {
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
