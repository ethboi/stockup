// Checks the home page on the local site: it reads without script, the phone plays the top clip, and its links go to the app.
const { chromium } = require("playwright-core");
const BASE = process.argv[2] || "http://localhost:3041";
// Hosted, the home page and the app answer on two names, and links between them are absolute.
const LIVE = !BASE.includes("localhost");
const APP = LIVE ? "https://app.popching.com" : "";
const HOME = LIVE ? "https://popching.com/" : "/home";
let passed = 0, total = 0;
const check = (name, ok, note = "") => { total++; if (ok) passed++; console.log(ok ? "PASS" : "FAIL", name, note); };
(async () => {
  const browser = await chromium.launch();

  // Without script: the words are in the page the server sends.
  const plain = await (await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 860 } })).newPage();
  await plain.goto(BASE + "/home");
  check("the headline is there without script", (await plain.locator("h1").innerText()).includes("Watch the clip."));
  check("the two things to try are there without script", (await plain.locator(".try .demo h3").count()) === 2);
  check("the sell rule is under the headline without script", (await plain.locator(".hero-rule").innerText()).includes("the buy button closes"));
  check("it says plainly it runs on Base Sepolia", (await plain.locator(".stages p").innerText()).includes("Base Sepolia"));
  // The clips come with the page, so they do not pop in once the feed is fetched.
  check("the clips on the feed are there without script", (await plain.locator(".wall .clip").count()) >= 2);

  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).split("\n")[0]));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  await page.goto(BASE + "/home", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".phone video", { timeout: 20000 });
  await page.waitForTimeout(1500);
  const a = await page.evaluate(() => { const v = document.querySelector(".phone video"); return { t: v.currentTime, muted: v.muted, paused: v.paused }; });
  await page.waitForTimeout(900);
  const b = await page.evaluate(() => document.querySelector(".phone video").currentTime);
  check("the clip in the phone plays, silently", !a.paused && a.muted && b !== a.t, JSON.stringify(a));
  check("the phone cannot be operated by keyboard or pointer", await page.evaluate(() => document.querySelector(".phone-screen").inert === true));
  const clipLink = await page.locator(".phone-link").getAttribute("href");
  check("a tap on the phone opens that clip in the app", new RegExp(`^${APP}/c/\\d+$`).test(clipLink), clipLink);
  check("the creators' button goes to posting", (await page.locator(".outro-words a").getAttribute("href")) === `${APP}/new`);
  check("the lit button opens the app", (await page.locator(".hero .cta").getAttribute("href")) === `${APP}/`);
  await page.waitForSelector(".wall-row a.clip", { timeout: 20000 });
  const wall = await page.locator(".wall-row a.clip").evaluateAll((els) => els.map((a) => a.getAttribute("href")));
  check("the wall shows clips, each linked to itself in the app", wall.length >= 4 && wall.every((h) => new RegExp(`^${APP}/c/\\d+$`).test(h)), wall.join(" "));
  check("the tape runs every listed stock", (await page.locator(".site-tape-run > span").count()) >= 16);

  check("the page has no language switch: English only", (await page.locator(".site-nav .lang").count()) === 0);

  await page.locator(".hero-how").click();
  await page.waitForTimeout(700);
  check("How it works scrolls to the things to try", await page.evaluate(() => document.querySelector("#how").getBoundingClientRect().top < 200));

  // The wall plays while it is on screen.
  await page.evaluate(() => document.querySelector(".wall").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(2500);
  const playing = await page.evaluate(() => [...document.querySelectorAll(".wall-row video")].filter((v) => !v.paused && v.currentTime > 0 && v.muted).length);
  check("the clips on the wall play, silently", playing >= 4, String(playing));

  // Hold to buy: the burst of foil comes up, and the card goes back to rest by itself.
  await page.evaluate(() => document.querySelector(".try").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(600);
  const box = await page.locator(".try .hold").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(850);
  await page.mouse.up();
  check("holding the demo button brings up PopChing", await page.waitForSelector(".pop-win .win-you", { timeout: 3000 }).then(() => true).catch(() => false));
  await page.waitForTimeout(4200);
  check("the demo goes back to rest by itself", (await page.locator(".pop-win").count()) === 0);
  await page.locator(".try .hold").focus();
  await page.keyboard.press("Enter");
  check("the demo button works from the keyboard", await page.waitForSelector(".pop-win", { timeout: 2000 }).then(() => true).catch(() => false));

  // The sell switch: once it has shown itself, flipping it closes the button and flipping it back opens it.
  await page.waitForTimeout(1500);
  await page.locator(".switch-row").click();
  await page.waitForTimeout(500);
  const afterOne = await page.locator(".switch-row").getAttribute("aria-checked");
  check("the switch marks the clip Sold and closes its button", afterOne === "true" && (await page.locator(".sell .clip-sold").count()) === 1 && (await page.locator(".sell .closed").count()) === 1);
  await page.locator(".switch-row").click();
  await page.waitForTimeout(500);
  check("flipping it back opens the button again", (await page.locator(".sell .sell-open").count()) === 1 && (await page.locator(".sell .clip-sold").count()) === 0);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);

  await page.locator(".phone-link").click();
  await page.waitForURL(/\/c\/\d+/, { timeout: 15000 });
  await page.waitForSelector(".slide video", { timeout: 20000 });
  check("the clip opens in the app", true, page.url());

  // And back: the app's wallet sheet links to the home page.
  await page.locator(".wallet").click();
  check("the app links back to the home page", (await page.locator(".sheet-about").getAttribute("href")) === HOME);

  // Reduced motion: the clip is held still.
  const calm = await (await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" })).newPage();
  await calm.goto(BASE + "/home", { waitUntil: "domcontentloaded" });
  await calm.waitForSelector(".phone video", { timeout: 20000 });
  await calm.waitForTimeout(1500);
  check("with reduced motion the clip is held still", await calm.evaluate(() => document.querySelector(".phone video").paused));
  await calm.waitForSelector(".wall-row a.clip", { timeout: 20000 });
  await calm.evaluate(() => document.querySelector(".wall").scrollIntoView({ block: "center" }));
  await calm.waitForTimeout(1800);
  check("with reduced motion the wall and the tape stay still", await calm.evaluate(() => [...document.querySelectorAll(".wall-row video")].every((v) => v.paused) && getComputedStyle(document.querySelector(".site-tape-run")).animationName === "none"));

  check("no page errors", errors.length === 0, [...new Set(errors)].join(" | "));
  await browser.close();
  console.log(`${passed} of ${total} passed`);
})();
