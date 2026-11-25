// Screenshots for the guide page that the other checks do not take: the post
// page and the studio's "Create your own" form. Guest buys $20, takes the
// pictures, then sells. Nothing is posted and Claude is not called.
// Usage: node guide_shots.cjs <outDir> [base]
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright-core");

const outDir = process.argv[2];
const BASE = process.argv[3] || "http://localhost:3041";

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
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
  await page.waitForSelector(".slide[data-active='true']:visible", { timeout: 60000 });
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
  await page.waitForSelector(".receipt", { timeout: 40000 });
  await page.locator(".win .btn", { hasText: "Done" }).click();

  await page.goto(BASE + "/new", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".pick-ai", { timeout: 30000 });
  await hideDev();
  await page.waitForTimeout(800);
  await shot("g-post");

  await page.locator(".pick-ai").click();
  await page.waitForSelector(".studio .presenter");
  await page.waitForTimeout(1200);
  await page.locator(".studio .presenter-new").click();
  await page.locator("#describe").fill("A grumpy robot cat in a tiny business suit who takes every red candle as a personal insult");
  await page.waitForTimeout(400);
  await page.locator("#describe").scrollIntoViewIfNeeded();
  await shot("g-describe");
  await page.locator(".studio .x").click();

  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Sell all", { timeout: 30000 });
  await hideDev();
  await page.locator("button", { hasText: "Sell all" }).first().click();
  await page.waitForSelector("text=/Sold for/", { timeout: 60000 });
  console.log("done");
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
