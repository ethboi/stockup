// Checks following: the plus on a clip, the Following tab, the button on a creator's page.
// Usage: node check_follow.cjs <outDir> [base]
const { chromium } = require("playwright-core");
const path = require("path");
const out = process.argv[2];
const BASE = process.argv[3] || "http://localhost:3041";
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(ok ? "PASS" : "FAIL", name, detail);
};

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".slide[data-active='true'] .follow-dot", { timeout: 90000 });
  await page.waitForTimeout(1500);
  const tabs = await page.locator(".feedtabs button").allInnerTexts();
  check("the feed has Following, For you and Market tabs", tabs.join("|") === "Following|For you|Market", tabs.join("|"));
  const box = await page.locator(".feedtabs").boundingBox();
  const wallet = await page.locator(".bar .wallet").boundingBox();
  const logo = await page.locator(".bar .logo").boundingBox();
  check("the tabs clear the logo and the wallet button", box.x > logo.x + logo.width && box.x + box.width < wallet.x, JSON.stringify({ box, wallet, logo }));
  await page.screenshot({ path: path.join(out, "f1-feed.png") });

  const who = await page.locator(".slide[data-active='true'] .who").first().innerText();
  await page.locator(".slide[data-active='true'] .follow-dot").click();
  await page.waitForTimeout(400);
  check("the plus turns to a tick once followed", (await page.locator(".slide[data-active='true'] .follow-dot").getAttribute("data-on")) === "true");
  await page.screenshot({ path: path.join(out, "f2-followed.png") });

  await page.locator(".feedtabs button", { hasText: "Following" }).click();
  await page.waitForTimeout(1200);
  const names = await page.locator(".slide .who").allInnerTexts();
  check("Following shows only that creator's clips", names.length > 0 && names.every((n) => n.split("\n")[0] === who.split("\n")[0]), names.join(" / "));
  await page.screenshot({ path: path.join(out, "f3-following.png") });

  await page.locator(".slide[data-active='true'] .rail-who a").click();
  await page.waitForSelector(".creator-head", { timeout: 30000 });
  await page.waitForTimeout(800);
  check("the creator's page says Following", (await page.locator(".follow-btn").innerText()) === "Following");
  await page.locator(".follow-btn").click();
  await page.waitForTimeout(300);
  check("unfollowing there turns it back to Follow", (await page.locator(".follow-btn").innerText()) === "Follow");
  await page.screenshot({ path: path.join(out, "f4-creator.png") });

  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".feedtabs button", { timeout: 60000 });
  await page.locator(".feedtabs button", { hasText: "Following" }).click();
  await page.waitForTimeout(800);
  check("with nobody followed, Following says how to start", await page.locator(".follow-empty").isVisible());
  await page.screenshot({ path: path.join(out, "f5-empty.png") });

  check("no page errors", errors.length === 0, errors.join(" | "));
  console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
  await browser.close();
})();
