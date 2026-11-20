# Stock Up

Short videos about stocks, from people who hold what they talk about.

A creator posts a short video about a stock, with a button that buys $5 of it
on Base. The button only works while the creator's own wallet holds that
stock. If they sell, the clip is stamped "Sold" and the link closes.

The feed is one clip per screen, swiped like any short-video app. A stock
nobody has posted about yet gets a market clip, drawn from its price data.

The stocks are Coinbase's tokenized stocks on Base. Buyers pay in USDC and the
stock goes straight to their own wallet.

## The three rules

1. **A creator must hold the stock.** The contract checks the creator's
   balance on every buy. Below the floor, the buy reverts.
2. **Every call is stamped.** Posting a call records the block time, the
   creator's caption and the hash of their video on chain. None of the three
   can be edited or removed.
3. **Every buyer gets a link.** After a buy the buyer holds the stock, so they
   can post a clip of their own.

One percent of each buy goes to the creator whose link was used, in USDC, in
the same transaction. The contract takes nothing else, and the fee cannot be
changed.

## What is in this repo

| Folder | What it is |
| --- | --- |
| `contracts/` | The `StockUp` contract, its tests, and a simulation against live Base state |
| `web/` | The site: the video feed, buying, posting a clip, creator pages, selling |
| `web/samples/` | Four stand-in videos for the local chain, and the script that renders them |
| `docs/` | The spec |

## Status

**It runs on a local test chain only. Nothing is deployed to Base.**

Working today, on the local chain with stand-in tokens and live market prices:

- The feed: videos play by themselves, one per screen, with swipe, pause and sound,
  and a second tab with a market board for every listed stock
- Posting a call with a video and a caption, with the hold check and the stamp
- Buying $5, $20 or $50 through a call, with the fee paid to the creator
- Market clips for stocks with no call, bought with no creator and no fee
- The link closing when the creator sells
- A receipt, and a way for the buyer to post their own clip
- Creator pages and a "my stocks" page with selling
- English and Japanese

Checked against Base mainnet without sending anything
(`contracts/scripts/simulate-mainnet.ts`): a real stock token, a real
KyberSwap route, the fee, delivery to the buyer, and the buy failing after the
creator sells.

Not done yet:

- The contract is not deployed to Base
- Videos are kept on the local disk. A hosted site needs an object store
- The sample videos are stand-ins (a hook, a made-up chart and three reasons,
  drawn by a script), not footage of anyone
- Builder Code credit, paid network fees and buying with no wallet pop-up are
  untested
- Names for wallets (Base names, Farcaster)
- "Holds since" dates on the seal

## Run it locally

You need Node 20 or newer and pnpm.

```sh
# 1. Contracts: install, test
cd contracts
pnpm install
pnpm test

# 2. Start a local chain (leave it running)
pnpm hardhat node

# 3. In another terminal: deploy the stand-in tokens and the contract,
#    place the sample videos, post four calls and add some test buyers
cd contracts
pnpm hardhat run scripts/dev-chain.ts --network localhost

# 4. The site
cd ../web
pnpm install
pnpm dev
```

Open http://localhost:3000. The site offers three test wallets: a buyer and
two creators who already hold stock and have clips posted. No browser wallet
is needed.

To open it on a phone on the same network, put the computer's address in
`web/.env.local` as `DEV_ORIGINS=192.168.1.20` and open
`http://192.168.1.20:3000` on the phone. Wallet requests go through the site,
so the test chain itself stays on the computer.

Real stock tokens on Base are built into the chain itself, so a local node
cannot fork them. The local chain uses mock tokens instead, priced from the
live market.

## Check it against Base mainnet

```sh
cd contracts
pnpm sim:mainnet
```

This runs a creator's call and a $5 buy of NVDA against current Base state
using an `eth_call` with a state override. It sends no transaction and needs
no key or funds.

## How a buy works

1. The buyer picks an amount. The site asks KyberSwap for a route from USDC to
   the stock, with the contract as sender and the buyer as recipient.
2. The buyer's wallet calls `buy(callId, usdcIn, minStockOut, route)`.
3. The contract checks the call is open and the creator still holds the floor.
4. It takes the USDC, sends 1% to the creator, and runs the route with the
   rest. The swap delivers the stock to the buyer.
5. The contract checks the buyer's stock balance rose by at least
   `minStockOut`, and returns any USDC the swap did not use.

The contract never holds stock, and holds USDC only for the length of one buy.

## Videos

A video can be up to 60 seconds and 40 MB, as MP4, MOV or WebM. The site
stores it under the SHA-256 of its bytes, and the call carries that hash on
chain. A different file has a different hash, so the video behind a call
cannot be swapped for another later.

`web/samples/make/render.cjs` renders the four stand-in videos. It needs
ffmpeg and a copy of playwright-core.

## The look

A short-video app: the feed is video edge to edge with white lettering over
it, and every other screen is white paper with dark ink. One colour belongs
to the app, the vermilion of a Japanese name seal.

The Japanese touches are few, and each does a job:

- The creator's seal (hanko) sits where a profile picture would. It is their
  proof of holding, and it is stamped on the receipt after a buy.
- The day's move is lettered as a katakana sound effect: ドドドッ for a surge,
  ズドーン for a drop, with the figure under it.
- The stock's name runs down the edge of its clip in katakana.
- A market board draws the price as candles, with every listed stock running
  past on a tape in lamp lettering.
- A closed call is stamped 売 (sold).
- The logo is 株 (stock), and the buy button carries 買 (buy).
- Red means up and blue means down, as on Japanese market boards.

## Environment

The site runs against the local chain unless told otherwise.

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_CHAIN` | `base` for Base mainnet. Anything else is the local chain |
| `NEXT_PUBLIC_STOCKUP_ADDRESS` | The deployed contract on Base |
| `NEXT_PUBLIC_BASE_RPC` | A Base RPC URL. Defaults to the public one |
| `NEXT_PUBLIC_BUILDER_CODE` | The app's Builder Code, added to every transaction |
| `BLOCKED_COUNTRIES` | Countries that can watch but not buy or post. Defaults to `US` |
| `VIDEO_DIR` | Where videos are kept. Defaults to `web/.data/videos` |
| `DEV_ORIGINS` | Other devices allowed to load the dev site, by hostname or address |

## Licence

MIT
