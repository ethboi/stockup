// Checks the wallet choices on the test-network build as far as a test can go
// without a person: which choices show, and that Coinbase Wallet opens its own
// sign-in window. Usage: node check_wallets.cjs [base]
const { chromium } = require("playwright-core");
const BASE = process.argv[2] || "http://localhost:3041";
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(ok ? "PASS" : "FAIL", name, detail);
};

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".bar .wallet", { timeout: 90000 });
  await page.locator(".bar .wallet").click();
  await page.waitForSelector(".sheet .stack button", { timeout: 15000 });
  const choices = await page.locator(".sheet .stack button").allInnerTexts();
  check("the wallet sheet lists the choices", choices.length >= 2, choices.join(" | "));
  check("with no wallet app in the browser, no browser-wallet choice is offered", !choices.some((c) => /browser/i.test(c)), choices.join(" | "));

  const baseButton = page.locator(".sheet .stack button", { hasText: "Coinbase Wallet" });
  if (await baseButton.count()) {
    const popup = context.waitForEvent("page", { timeout: 20000 }).catch(() => null);
    await baseButton.click();
    const win = await popup;
    if (win) await win.waitForLoadState("domcontentloaded").catch(() => {});
    const url = win ? win.url() : "";
    check("Coinbase Wallet opens Coinbase's sign-in window", /keys\.coinbase\.com|coinbase\.com/.test(url), url);
    if (win) {
      await win.waitForTimeout(3000);
      const text = (await win.locator("body").innerText().catch(() => "")).slice(0, 200).replace(/\s+/g, " ");
      check("the window shows a sign-in or create step", /passkey|sign in|create|continue|account/i.test(text), text);
      await win.close();
    }
  } else check("Coinbase Wallet is offered", false, choices.join(" | "));

  check("no page errors", errors.length === 0, errors.join(" | "));
  console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
  await browser.close();
})();
