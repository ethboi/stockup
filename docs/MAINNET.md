# Moving PopChing to Base mainnet

The test build runs on Base Sepolia with stand-in tokens. This is the list
for switching popching.com to Base mainnet, with the real stock tokens and
real USDC. Everything that can be done without sending a transaction is
already done and checked (see the end).

## What it costs

- **Deploying:** about 5.4 million gas for both contracts and the 16 stock
  listings. At Base's gas price on 24 Nov 2026 that was 0.00003 ETH (a few
  cents), plus a smaller L1 data fee. Put 0.001 ETH in the deployer wallet.
- **Using it:** each buy is $1 to $50 of USDC plus about a cent of gas. Of
  every buy through a clip, 1% goes to the clip's creator.

## Decisions to make first

1. **Deployer wallet.** Make a fresh wallet just for deploying. Put its
   private key in `contracts/.env` as `BASE_DEPLOYER_KEY` and 0.001 ETH on
   Base in it. Never use a wallet that holds anything else.
2. **Owner.** Set `OWNER` to the wallet that should control listings and
   pausing, normally your main wallet. Each contract is offered to it, and it
   must accept once on each contract (`acceptOwnership()`, through Basescan's
   Write tab). Until then the deployer stays owner. The deploy refuses to
   run without `OWNER` (`OWNER=deployer` keeps the deployer on purpose). A
   multisig such as a Safe is the safest owner: the owner can list stocks,
   change the swap router and pause buys.
3. **The test build.** Switching the `popching-app` Vercel project to
   mainnet takes the test build off popching.com. To keep it, make a second
   Vercel project from the same branch with `NEXT_PUBLIC_CHAIN=testnet` on
   `test.popching.com`.
4. **Clips on day one.** On mainnet the feed starts with market clips only.
   A creator clip needs a wallet holding at least $10 of that stock. The AI
   example creators exist only on the test build. Real clips from real people,
   starting with yours, are what counts for traction.

## Steps

From `contracts/`:

```bash
pnpm hardhat run scripts/deploy-base.ts --network base
```

This is a dry run. It reads today's prices, prints each stock's holding
floor (about $10) and the gas cost, and sends nothing. If that looks right:

```bash
CONFIRM=base OWNER=0xYourMainWallet pnpm hardhat run scripts/deploy-base.ts --network base
```

The script writes the addresses to `web/src/chain/base.json`. Commit that
file.

In Vercel (`popching-app`, production):

- `NEXT_PUBLIC_CHAIN` = `base`
- `SERVER_RPC`: optional but worth it, a private Base RPC address (Alchemy,
  QuickNode and the like, with the key in the URL). The public one limits
  how often it can be asked, and the site's server asks it on every page.
  Only the server reads this variable, so the key stays private. Mark it
  Sensitive in Vercel.
- `NEXT_PUBLIC_BASE_RPC`: leave it unset unless you have a Base RPC address
  that is safe to publish. Anything named `NEXT_PUBLIC_` is sent to every
  visitor's browser, so a key in it is public. If you want visitors'
  wallets on a private RPC too, use a separate key locked to
  app.popching.com in the provider's settings.
- leave `NEXT_PUBLIC_BUILDER_CODE` (`bc_peiycl5m`) as it is

Then deploy the site from `web/` (`vercel deploy --prod`, then `pnpm warm`),
and from `web/`:

```bash
node scripts/check-base.mjs
```

That is read-only. It checks that the contracts are on Base and point at each
other, every stock in the feed is listed, sells and buys are priced through
KyberSwap, and visitors from the US cannot buy.

Then the first real buy: a $5 buy through a clip, from a wallet that is not
the creator's. Check the creator received 5 cents and the Basescan
transaction ends with the Builder Code.

Traction from then on:

```bash
node scripts/stats.mjs --base
```

## Already checked (24 Nov 2026)

- A security review of both contracts and the site's server code. Nothing
  can take or trap funds. Fixed since: buys under one USDC are refused (they
  could pad a creator's record), the deploy needs an owner, the site checks
  the router on sells as well as buys and refuses a route more than 10%
  under the market price, and the site sends headers that stop other sites
  framing it.

- `pnpm sim:mainnet`: a creator buys real NVDA, posts, a buyer buys $5
  through a real KyberSwap route, the creator gets exactly 1%, the contract
  keeps nothing, the creator sells, and the next buy fails. 9 of 9 checks pass
  against live Base state, in a single eth_call.
- `deploy-base.ts` dry run against Base: all 16 stocks have a USDC price and 8
  decimals; gas estimated.
- The site built with `NEXT_PUBLIC_CHAIN=base` against Base: 15 stocks in the
  feed (AAOI's pool is under the $200k rule), no page errors on the feed, Top,
  My stocks, Post, My cards and the home page; the wallet sheet offers
  Coinbase Wallet (plus a browser wallet where one is installed); a real
  KyberSwap sell quote; US visitors are refused buys (HTTP 451).

The stock tokens are built into Base itself, so they cannot run on a copy of
Base on another machine. That is why the buy is rehearsed in an eth_call
rather than on a local copy.
