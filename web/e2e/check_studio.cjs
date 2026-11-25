// Makes a clip with an AI presenter on the test-network build and posts it:
// guest wallet, buy $20, open the studio, make the clip (voice and music),
// post it, then sell so the clip closes and leaves the feed.
// Usage: node check_studio.cjs <outDir> [base]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const outDir = process.argv[2];
const BASE = process.argv[3] || "http://localhost:3041";

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(ok ? "PASS" : "FAIL", name, detail);
};

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).split("\n")[0]));
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 200)));
  const hideDev = () => page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((e) => e.remove()));
  const shot = (name) => page.screenshot({ path: `${outDir}/${name}.png` });
  const hold = async () => {
    const box = await page.locator(".hold").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
  };

  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".slide[data-active='true']:visible", { timeout: 30000 });
  await hideDev();
  await page.waitForTimeout(1500);

  await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").click();
  await page.waitForSelector(".sheet");
  await page.locator(".sheet .btn", { hasText: "Try as a guest" }).click();
  await page.waitForFunction(() => /test dollars added/.test(document.querySelector(".toast")?.textContent ?? ""), null, { timeout: 40000 });
  const guestKey = await page.evaluate(() => localStorage.getItem("popching.guest"));
  if (guestKey) {
    const { privateKeyToAccount } = await import("viem/accounts");
    fs.appendFileSync(path.join(__dirname, "test-wallets.txt"), `${privateKeyToAccount(guestKey).address} ${new Date().toISOString()} ${BASE}\n`);
  }
  await page.waitForSelector(".sheet .hold:not([disabled])", { timeout: 10000 });
  await page.locator(".amounts button", { hasText: "$20" }).click();
  await page.waitForTimeout(400);
  await hold();
  const bought = await page.waitForSelector(".receipt", { timeout: 40000 }).then(() => true).catch(() => false);
  check("a guest buys $20", bought);
  await page.locator(".win .btn", { hasText: "Done" }).click();

  const PUPPET = !!process.env.PUPPET;
  if (PUPPET) {
    const drawn = fs.readFileSync(process.env.PRESENTER_FILE || path.join(__dirname, "fixtures", "test-presenter.json"), "utf8");
    await page.evaluate((p) => localStorage.setItem("popching.presenters", JSON.stringify([JSON.parse(p)])), drawn);
  }
  await page.goto(BASE + "/new", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".compose", { timeout: 30000 });
  await hideDev();
  const ask = page.locator(".pick-ai");
  const offered = await ask.waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  check("the post page offers to make the clip with AI", offered, offered ? await ask.innerText() : "");
  await ask.click();
  await page.waitForSelector(".studio .presenter");
  await page.waitForTimeout(800);
  const presenters = await page.locator(".studio .presenter").count();
  check("the studio shows the presenters", presenters >= 6, `${presenters}`);
  await shot("s1-studio");

  // Pick Leo (or the drawn one) and the second idea.
  await page.locator(".studio .presenter", { hasText: PUPPET ? process.env.PRESENTER_NAME || "Bolt" : "Leo" }).click();
  await page.locator(".studio .ideas .chip", { hasText: "Idea 2" }).click();
  if (process.env.SCRIPT) await page.locator("#script").fill(process.env.SCRIPT);
  const script = await page.locator("#script").inputValue();
  check("an idea fills the script", script.length > 40, script);
  await shot("s2-script");

  const started = Date.now();
  await page.locator(".studio .btn-main", { hasText: "Make the clip" }).click();
  // The voice model downloads the first time.
  await page.waitForSelector(".studio-stage:not([hidden]) canvas", { timeout: 240000 });
  console.log("voice ready after", Math.round((Date.now() - started) / 1000), "s");
  await page.waitForTimeout(3500);
  await shot("s3-recording");
  await page.waitForTimeout(3000);
  await shot("s4-recording");
  const done = await page.waitForSelector(".studio-done video", { timeout: 240000 }).then(() => true).catch(() => false);
  check("the clip is made", done, done ? "" : await page.locator(".studio").innerText());
  console.log("clip made after", Math.round((Date.now() - started) / 1000), "s");

  if (done) {
    const info = await page.evaluate(async () => {
      const v = document.querySelector(".studio-done video");
      await new Promise((r) => (v.readyState >= 1 ? r() : (v.onloadedmetadata = r)));
      const blob = await fetch(v.src).then((r) => r.blob());
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return { type: blob.type, size: blob.size, b64: btoa(bin) };
    });
    const file = path.join(outDir, `studio-clip.${info.type.includes("mp4") ? "mp4" : "webm"}`);
    fs.writeFileSync(file, Buffer.from(info.b64, "base64"));
    check("the clip is a real video file", info.size > 100_000, `${info.type} ${Math.round(info.size / 1024)} KB -> ${file}`);
    await shot("s5-done");
    if (PUPPET) {
      await browser.close();
      const passed = results.filter((r) => r.ok).length;
      console.log(`${passed} of ${results.length} passed`);
      process.exit(passed === results.length ? 0 : 1);
    }

    await page.locator(".studio .btn-main", { hasText: "Use this clip" }).click();
    const picked = await page.waitForSelector(".pick video", { timeout: 10000 }).then(() => true).catch(() => false);
    check("the clip goes into the post form", picked);

    // The site leaves this clip out of the feed once sold (TEST_LINE in src/lib/feed.ts).
    await page.locator("#line").pressSequentially("Bought it as a guest. Now I hold it too.", { delay: 10 });
    await page.locator(".btn-main", { hasText: "Post the clip" }).click();
    const live = await page.waitForSelector("text=Your clip is live", { timeout: 90000 }).then(() => true).catch(() => false);
    check("the AI clip uploads and posts", live, live ? "" : await page.locator(".sheetpage").innerText());
    if (live) {
      await page.locator(".sheetpage .btn-main:visible").click();
      const plays = await page.waitForSelector(".slide[data-active='true']:visible video", { timeout: 20000 }).then(() => true).catch(() => false);
      await page.waitForTimeout(2500);
      check("the posted AI clip plays in the feed", plays);
      await shot("s6-in-feed");
    }
  }

  // Sell, so the clip closes and leaves the feed.
  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Sell all", { timeout: 30000 });
  await hideDev();
  await page.locator("button", { hasText: "Sell all" }).first().click();
  const sold = await page.waitForSelector("text=/Sold for/", { timeout: 60000 }).then(() => true).catch(() => false);
  check("selling afterwards works", sold);

  check("no page errors", errors.length === 0, errors.join(" | "));
  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log(`${passed} of ${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
