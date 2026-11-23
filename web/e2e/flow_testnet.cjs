// Runs the visitor's path on the test-network build: open as a guest, get test
// dollars, buy, post a clip, sell. Usage: node flow_testnet.cjs <outDir> [base]
const { chromium } = require("playwright-core");

const outDir = process.argv[2];
const BASE = process.argv[3] || "http://localhost:3041";
const SAMPLE = process.env.SAMPLE || require("node:path").join(__dirname, "..", "samples", "ttwo.mp4");

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(ok ? "PASS" : "FAIL", name, detail);
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    recordVideo: { dir: outDir, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).split("\n")[0]));
  const failed = [];
  page.on("response", (r) => {
    // Base's public test node refuses eth_fillTransaction (401), and viem then fills the transaction itself.
    const refusedFill = r.status() === 401 && /"eth_fillTransaction"/.test(r.request().postData() || "");
    if (r.status() >= 400 && !/favicon/.test(r.url()) && !refusedFill) failed.push(`${r.status()} ${r.url().replace(BASE, "")}`);
    if (process.env.SHOW_FAILED && r.status() >= 400) {
      const body = (r.request().postData() || "").slice(0, 160);
      r.text().then((t) => console.log("FAILED", r.status(), r.url(), body, "->", t.slice(0, 160))).catch(() => {});
    }
  });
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
  await page.waitForTimeout(2500);

  const playing = await page.evaluate(async () => {
    const slide = [...document.querySelectorAll('.slide[data-active="true"]')].find((el) => el.getClientRects().length);
    const v = slide?.querySelector("video");
    if (!v) return false;
    const a = v.currentTime;
    await new Promise((r) => setTimeout(r, 700));
    return v.currentTime !== a;
  });
  check("the feed opens on a creator's clip and its video plays", playing);
  await shot("1-feed");

  // Buy: the sheet offers a guest wallet first.
  await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").click();
  await page.waitForSelector(".sheet");
  await page.waitForTimeout(600);
  const offered = await page.locator(".sheet .stack .btn").allInnerTexts();
  check("the buy sheet offers a guest wallet first", offered[0] === "Try as a guest", offered.join(" | "));
  await shot("2-choose");
  await page.locator(".sheet .btn", { hasText: "Try as a guest" }).click();

  const asking = await page.waitForSelector(".toast", { timeout: 8000 }).then(() => true).catch(() => false);
  check("it says test dollars are on the way", asking, asking ? await page.locator(".toast").innerText() : "");
  await shot("3-funding");
  const added = await page
    .waitForFunction(() => /test dollars added/.test(document.querySelector(".toast")?.textContent ?? ""), null, { timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  check("$100 of test dollars arrive", added, added ? await page.locator(".toast").innerText() : "");

  // The guest wallet this run made is the project's own, not a visitor's: it is
  // written down so the traction numbers (contracts/scripts/stats.mjs) leave it out.
  const guestKey = await page.evaluate(() => localStorage.getItem("popching.guest"));
  if (guestKey) {
    const { privateKeyToAccount } = await import("viem/accounts");
    const address = privateKeyToAccount(guestKey).address;
    require("node:fs").appendFileSync(require("node:path").join(__dirname, "test-wallets.txt"), `${address} ${new Date().toISOString()} ${BASE}\n`);
  }
  await shot("4-funded");

  await page.waitForSelector(".sheet .hold:not([disabled])", { timeout: 10000 });
  await page.waitForTimeout(500);
  check("the sheet says it is a test network", /pretend/.test(await page.locator(".sheet").innerText()));
  await shot("5-sheet");
  await hold();
  const bought = await page.waitForSelector(".receipt", { timeout: 40000 }).then(() => true).catch(() => false);
  check("holding the button buys $5 as a guest", bought, bought ? (await page.locator(".receipt").innerText()).replace(/\n/g, " / ") : await page.locator(".sheet").innerText());
  await page.waitForTimeout(1500);
  await shot("6-popching");

  // The receipt offers the clip's card; collecting it mints the card to the guest wallet.
  const offer = page.locator(".receipt .btn-card");
  const cardOffered = await offer.waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  check("the receipt offers the clip's card", cardOffered, cardOffered ? await offer.innerText() : "");
  if (cardOffered) {
    await offer.click();
    const got = await page.waitForSelector(".collect-done", { timeout: 40000 }).then(() => true).catch(() => false);
    const said = got ? await page.locator(".collect-done").innerText() : await page.locator(".receipt").innerText();
    check("collecting the card gives it a number", got && /card #\d+/.test(said), said.replace(/\n/g, " "));
    await shot("6b-collected");
  }

  // $5 is under the floor for posting, so buy $20 more of the same stock.
  await page.locator(".win .btn", { hasText: "Done" }).click();
  await page.waitForTimeout(500);
  await page.locator(".slide[data-active='true']:visible :is(.buy, .tag-buy)").click();
  await page.waitForSelector(".sheet .hold");
  await page.waitForTimeout(700);
  await page.locator(".amounts button", { hasText: "$20" }).click();
  await page.waitForTimeout(400);
  await hold();
  const again = await page.waitForSelector(".receipt", { timeout: 40000 }).then(() => true).catch(() => false);
  check("a second buy of $20 goes through", again, again ? "" : await page.locator(".sheet").innerText());
  await page.waitForTimeout(800);

  // My stocks: the holding, and what is left to spend.
  await page.locator(".win .btn", { hasText: "Done" }).click();
  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".cash b", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(2500);
  const cash = await page.locator(".cash").innerText();
  check("My stocks shows $75 of test dollars left", /Test dollars to spend/.test(cash) && /\$75\.00/.test(cash), cash.replace(/\n/g, " "));
  await shot("7-mine");

  // My cards: the card just collected, in its trader's set.
  await page.goto(BASE + "/cards", { waitUntil: "domcontentloaded" });
  const set = await page.waitForSelector(".card-set", { timeout: 30000 }).then(() => true).catch(() => false);
  const sets = set ? await page.locator(".sheetpage").innerText() : "";
  check("My cards shows the card in its trader's set", set && /#\d+ of \d+/.test(sets) && /of \d+|Set complete/.test(sets), sets.replace(/\n/g, " ").slice(0, 160));
  await shot("7b-cards");

  // The wallet pill and sheet.
  const pill = await page.locator(".wallet").innerText();
  check("the wallet shows as Guest", /Guest/.test(pill), pill);
  await page.locator(".wallet").click();
  await page.waitForSelector(".sheet");
  await page.waitForTimeout(500);
  await shot("8-wallet");
  const sheet = await page.locator(".sheet").innerText();
  check("the wallet sheet explains the guest wallet and offers test dollars", /Get test dollars/.test(sheet) && /kept in this browser/.test(sheet));
  await page.locator(".sheet .x").click();

  // Post a clip for the stock just bought.
  await page.goto(BASE + "/new", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".compose", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(800);
  await page.locator("#video").setInputFiles(SAMPLE);
  await page.waitForSelector(".pick video", { timeout: 10000 });
  // The site leaves this clip out of the feed once it is sold (TEST_LINE in src/lib/feed.ts): keep the two in step.
  await page.locator("#line").pressSequentially("Bought it as a guest. Now I hold it too.", { delay: 12 });
  await page.waitForTimeout(500);
  await page.locator(".btn-main", { hasText: "Post the call" }).click();
  const live = await page.waitForSelector("text=Your call is live", { timeout: 60000 }).then(() => true).catch(() => false);
  check("the guest can post a clip with a video", live, live ? "" : await page.locator(".sheetpage").innerText());
  await page.waitForTimeout(800);
  await shot("9-posted");

  if (live) {
    await page.locator(".sheetpage .btn-main:visible").click();
    const plays = await page.waitForSelector(".slide[data-active='true']:visible video", { timeout: 20000 }).then(() => true).catch(() => false);
    await page.waitForTimeout(2000);
    check("the new clip opens in the feed with its video", plays);
    await shot("10-own-clip");
  }

  // Sell everything.
  await page.goto(BASE + "/me", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("text=Sell all", { timeout: 20000 });
  await hideDev();
  await page.locator("button", { hasText: "Sell all" }).first().click();
  const sold = await page.waitForSelector("text=/Sold for/", { timeout: 40000 }).then(() => true).catch(() => false);
  check("selling works", sold, sold ? await page.locator(".note").first().innerText() : "");
  await page.waitForTimeout(800);
  await shot("11-sold");

  // The home page.
  await page.goto(BASE + (process.argv[4] || "/home"), { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hero h1", { timeout: 20000 });
  await hideDev();
  await page.waitForTimeout(2500);
  const home = await page.locator("main").innerText();
  check("the home page says where the build stands", /Where it stands/.test(home) && /test network/.test(home));
  await page.screenshot({ path: `${outDir}/12-home.png`, fullPage: true });

  check("no page errors", errors.length === 0, errors.join(" | "));
  check("no failed requests", failed.length === 0, failed.slice(0, 6).join(" | "));

  await context.close();
  await browser.close();
  console.log(results.filter((r) => r.ok).length + " of " + results.length + " passed");
})();
