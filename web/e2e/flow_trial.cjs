// Runs a visitor's path through trial mode: claim, buy, post a clip, sell, top up, start over.
// Usage: node flow_trial.cjs <outDir> [base] [homePath] [hostRule]
const { chromium } = require("playwright-core");

const outDir = process.argv[2];
const BASE = process.argv[3] || "http://localhost:3041";
const HOME = process.argv[4] || BASE + "/home";
const RULES = process.argv[5];
const SAMPLE = process.env.SAMPLE || require("node:path").join(__dirname, "..", "samples", "ttwo.mp4");

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(ok ? "PASS" : "FAIL", name, detail);
};

(async () => {
  const browser = await chromium.launch({ args: RULES ? [`--host-resolver-rules=${RULES}`] : [] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).split("\n")[0]));
  const failed = [];
  page.on("response", (r) => {
    if (r.status() >= 400 && !/favicon/.test(r.url())) failed.push(`${r.status()} ${r.url().replace(BASE, "")}`);
  });
  const hideDev = () => page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((e) => e.remove()));
  const shot = (name) => page.screenshot({ path: `${outDir}/${name}.png` });
  const text = (sel) => page.locator(sel).first().innerText();

  const hold = async () => {
    const box = await page.locator(".hold").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
  };
  const buy = async (amount) => {
    await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").click();
    await page.waitForSelector(".sheet .hold:not([disabled])", { timeout: 10000 });
    await page.waitForTimeout(500);
    // By position: the text of "$5" is also the start of "$50".
    if (amount) await page.locator(".amounts button").nth([5, 20, 50].indexOf(amount)).click();
    await page.waitForTimeout(300);
    await hold();
    return page.waitForSelector(".receipt", { timeout: 20000 }).then(() => true).catch(() => false);
  };
  const done = async () => {
    await page.locator(".win .btn", { hasText: "Done" }).click();
    await page.waitForTimeout(500);
  };

  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".slide[data-active='true']:visible", { timeout: 30000 });
  await hideDev();
  await page.waitForTimeout(3000);

  const playing = await page.evaluate(async () => {
    const slide = [...document.querySelectorAll('.slide[data-active="true"]')].find((el) => el.getClientRects().length);
    const v = slide?.querySelector("video");
    if (!v) return false;
    const a = v.currentTime;
    await new Promise((r) => setTimeout(r, 800));
    return v.currentTime !== a;
  });
  check("the feed opens on a creator's clip and its video plays", playing);
  check("the top bar says Trial", /^Trial$/.test((await text(".wallet")).trim()), await text(".wallet"));
  // A clip's buy chip says "Buy $5" and names the stock to a screen reader; a board's button says it all.
  const buyLabel = await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").evaluate((b) => b.getAttribute("aria-label") || b.innerText).catch(() => "");
  check("the clip has a buy button", /^Buy \$5 of [A-Z]+$/.test(buyLabel), buyLabel);
  const ticker = buyLabel.split(" ").pop();
  await shot("1-feed");

  // Buy: one claim, then hold.
  await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").click();
  await page.waitForSelector(".sheet");
  await page.waitForTimeout(600);
  const offered = await page.locator(".sheet .stack .btn").allInnerTexts();
  check("the buy sheet offers one thing: claim trial dollars", offered.length === 1 && offered[0] === "Claim $100 of trial dollars", offered.join(" | "));
  await shot("2-claim");
  await page.locator(".sheet .btn-main").click();
  const toast = await page.waitForSelector(".toast", { timeout: 4000 }).then(() => text(".toast")).catch(() => "");
  check("claiming says $100 was added", toast === "$100.00 of trial dollars added", toast);
  await page.waitForSelector(".sheet .hold:not([disabled])", { timeout: 5000 });
  await page.waitForTimeout(400);
  const sheet = await text(".sheet");
  check("the sheet says it is trial mode and pays in trial dollars", /Trial mode\. Prices are real/.test(sheet) && /Trial dollars/.test(sheet));
  check("the sheet quotes no holding for an example clip", /1% of your buy goes to/.test(sheet) && !/\$0\+/.test(sheet));
  await shot("3-sheet");
  await hold();
  const bought = await page.waitForSelector(".receipt", { timeout: 20000 }).then(() => true).catch(() => false);
  const receipt = bought ? (await text(".receipt")).replace(/\n/g, " / ") : await text(".sheet");
  check("holding the button buys $5", bought && /\$5\.00/.test(receipt) && /\$0\.05/.test(receipt), receipt);
  await page.waitForTimeout(1500);
  await shot("4-popching");
  await done();
  check("the top bar shows $95.00 left", /\$95\.00/.test(await text(".wallet")), (await text(".wallet")).replace(/\n/g, " "));
  const stillSame = await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").evaluate((b) => b.getAttribute("aria-label") || b.innerText).catch(() => "");
  check("the feed stays on the same clip after a buy", stillSame === buyLabel, stillSame);
  await shot("5-after");

  // $5 is under what a clip needs behind it, so buy $20 more.
  check("a second buy of $20 goes through", await buy(20));
  await done();

  // My stocks.
  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".cash b", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(2500);
  const cash = (await text(".cash")).replace(/\n/g, " ");
  check("My stocks shows $75.00 of trial dollars left", /Trial dollars to spend/.test(cash) && /\$75\.00/.test(cash), cash);
  const row = (await text(".rows .row")).replace(/\n/g, " ");
  check("My stocks shows the holding with a way to post and to sell", /Post a clip/.test(row) && /Sell all/.test(row), row);
  await shot("6-mine");

  // The trial's own sheet.
  await page.locator(".wallet").click();
  await page.waitForSelector(".sheet");
  await page.waitForTimeout(500);
  const trialSheet = await text(".sheet");
  check(
    "the trial sheet says what is left and when more can be claimed",
    /Trial mode/.test(trialSheet) && /\$75\.00 of trial dollars left/.test(trialSheet) && /less than \$50 left/.test(trialSheet),
  );
  check("claiming again is not offered while there is plenty left", (await page.locator(".sheet .btn-main").count()) === 0);
  await shot("7-trial-sheet");
  await page.locator(".sheet .x").click();

  // Post a clip for the stock just bought.
  await page.goto(BASE + `/new?stock=${ticker}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".compose", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(800);
  await page.locator("#video").setInputFiles(SAMPLE);
  await page.waitForSelector(".pick video", { timeout: 10000 });
  await page.locator("#line").pressSequentially("Bought it in the trial. Now I hold it too.", { delay: 10 });
  await page.waitForTimeout(400);
  check("the post screen says a trial clip is posted nowhere", /stays in this browser/.test(await text(".sheetpage")));
  await shot("8-compose");
  await page.locator(".btn-main", { hasText: "Post the clip" }).click();
  const live = await page.waitForSelector("text=Your trial clip is in the feed", { timeout: 20000 }).then(() => true).catch(() => false);
  check("the clip is posted", live, live ? "" : await text(".sheetpage"));
  await page.waitForTimeout(600);
  await shot("9-posted");

  let clipUrl = "";
  if (live) {
    await page.locator(".sheetpage .btn-main:visible").click();
    const plays = await page.waitForSelector(".slide[data-active='true']:visible video", { timeout: 20000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(2000);
    clipUrl = page.url();
    const meta = plays ? (await text(".slide[data-active='true']:visible .meta")).replace(/\n/g, " / ") : "";
    check("the new clip opens in the feed with its video", plays);
    check("it is marked as a trial clip by You, holding $10+", /Trial clip, only in this browser/.test(meta) && /You/.test(meta) && /Holds \$10\+/.test(meta), meta);
    await shot("10-own-clip");

    // Buying through your own clip takes no fee.
    const own = await buy(5);
    const ownReceipt = own ? (await text(".receipt")).replace(/\n/g, " / ") : "";
    check("a buy through your own clip takes no fee", own && /Through your own clip/.test(ownReceipt) && !/0\.05/.test(ownReceipt), ownReceipt);
    await done();

    // The video is kept in the browser, so it is still there after a reload.
    await page.reload({ waitUntil: "domcontentloaded" });
    const again = await page.waitForSelector(".slide[data-active='true']:visible video", { timeout: 20000 }).then(() => true).catch(() => false);
    check("the clip's video is still there after a reload", again);
    await hideDev();
  }

  // Sell everything: the clip closes.
  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Sell all", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(800);
  check("My stocks links to the visitor's own clips", (await page.locator(".earn").count()) === 1);
  await page.locator("button", { hasText: "Sell all" }).first().click();
  const sold = await page.waitForSelector("text=/Sold for/", { timeout: 20000 }).then(() => true).catch(() => false);
  check("selling works", sold, sold ? await text(".note") : "");
  await shot("11-sold");
  await page.waitForTimeout(800);
  const after = (await text(".cash")).replace(/\n/g, " ");
  const left = Number((after.match(/\$([\d.]+)/) || [])[1]);
  check("the dollars come back, less the creator's 1%", left > 99 && left < 100.5, after);

  if (clipUrl) {
    await page.goto(clipUrl, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".slide[data-active='true']:visible", { timeout: 20000 });
    await hideDev();
    await page.waitForTimeout(1500);
    const slide = (await text(".slide[data-active='true']:visible")).replace(/\n/g, " / ");
    check("after selling, the clip is marked Sold and its button is closed", /Sold/.test(slide) && (await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").count()) === 0, slide.slice(0, 160));
    await shot("12-closed");
  }

  // Run the dollars down: the faucet tops the trial up and the buy goes through.
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".slide[data-active='true']:visible :is(.buy, .tag-buy)", { timeout: 30000 });
  await hideDev();
  await page.waitForTimeout(1500);
  check("a buy of $50 goes through", await buy(50));
  await done();
  const third = await buy(50);
  await page.waitForTimeout(300);
  check("a buy with too little left claims more and goes through", third);
  await done();
  const pill = (await text(".wallet")).replace(/\n/g, " ");
  const now = Number((pill.match(/\$([\d.]+)/) || [])[1]);
  check("the top bar shows about $100 after the top-up", now > 99 && now < 100.5, pill);

  // Start over.
  await page.locator(".wallet").click();
  await page.waitForSelector(".sheet");
  await page.waitForTimeout(400);
  await page.locator(".sheet .btn", { hasText: "Start the trial over" }).click();
  await page.waitForTimeout(300);
  await shot("13-start-over");
  await page.locator(".sheet .btn", { hasText: "Press again" }).click();
  await page.waitForTimeout(600);
  check("starting over clears the trial", /^Trial$/.test((await text(".wallet")).trim()), await text(".wallet"));
  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".sheetpage .btn-main", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(600);
  check("My stocks asks for a claim again", /Claim \$100 of trial dollars/.test(await text(".sheetpage")));
  await shot("14-empty");

  // The home page.
  await page.goto(HOME, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hero h1", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(2500);
  const home = await text("main");
  check("the home page says the app is open in trial mode", /Where it stands/.test(home) && /Open in trial mode/.test(home) && /Trial mode\s+Now/.test(home));
  check("the home page shows no date from 1970", !/1 Jan/.test(home));
  await page.screenshot({ path: `${outDir}/15-home.png`, fullPage: true });

  check("no page errors", errors.length === 0, errors.join(" | "));
  check("no failed requests", failed.length === 0, failed.slice(0, 6).join(" | "));

  await context.close();
  await browser.close();
  console.log(results.filter((r) => r.ok).length + " of " + results.length + " passed");
})();
