# Browser checks

Each script opens the site in a phone-sized Chromium (Playwright) and walks
through what a visitor does, printing `PASS` or `FAIL` for every step.

| Script | What it walks through |
| --- | --- |
| `flow_testnet.cjs` | The test-network build: a guest wallet gets test dollars, buys $5 and $20 through a clip, posts a clip with a video, sells, and the home page says where the build stands |
| `check_home.cjs` | The home page: the clip in the phone plays, the wall of clips, the two demos, the links into the app, reduced motion |
| `check_follow.cjs` | Following a creator from a clip, the Following tab, the button on a creator's page |
| `check_wallets.cjs` | The wallet choices, and that Coinbase Wallet opens its own sign-in window |
| `flow_trial.cjs` | Trial mode (a site with no contracts behind it): claim, buy, post, sell, top up, start over |

Run them all:

```bash
pnpm e2e        # against the site on this machine, http://localhost:3041
pnpm e2e:live   # against https://app.popching.com and https://popching.com
```

They need Chromium for Playwright 1.63 (`npx playwright-core install chromium`
once). `flow_testnet` spends test dollars and test ETH from the guest desk on
Base Sepolia, which the faucet keeper refills.
