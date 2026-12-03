# PopChing

Short videos about stocks, from people who hold what they talk about. Built
for Base's Stocks Maxxing hackathon.

A creator posts a short video about a stock, with a button that buys $5 of it
on Base. The button only works while the creator's own wallet holds that
stock. If they sell, the clip is stamped "Sold" and the link closes.

The feed is one clip per screen, swiped like any short-video app. A stock
nobody has posted about yet gets a market clip, drawn from its price data.

The stocks are Coinbase's tokenized stocks on Base. Buyers pay in USDC and the
stock goes straight to their own wallet.

## Try it in two minutes

Open **https://app.popching.com** on a phone (or a desktop browser).

1. Swipe through the clips. Each shows who posted it, how much of the stock
   they hold, when they posted, and how the stock has moved since.
2. Press **Buy $5** on a clip and choose **Try as a guest** (or press **Try
   with test dollars** on My stocks, + or My cards). The site makes a wallet
   in your browser and gives it test ETH for gas and $100 of test dollars.
   Hold the button to buy. 1% goes to the creator.
3. With $10 or more of a stock you can post a clip of your own from **+**.
   No video of your own? **Make it with AI**: pick an AI presenter, pick or
   write a script (from the live price), and the clip is made in your
   browser, labelled as made with AI.
4. Sell it from **My stocks**, and your clip's link closes. The clip turns
   grey and says Sold; you can see one already at
   [app.popching.com/c/12](https://app.popching.com/c/12).
5. **Top** ranks creators by how their picks have done since they posted.
6. After a buy through a clip, **Collect** its card. **My cards** (from My
   stocks) keeps them by trader: each trader's clips are a set to complete.

The app runs on **Base Sepolia**, the Base test network, with stand-in stock
tokens and live prices from the real stock tokens on Base. No real money
moves. The contract is `StockUp` at
[`0xbbf5314261a937508ca86aabbeebc6ab90d5020b`](https://sepolia.basescan.org/address/0xbbf5314261a937508ca86aabbeebc6ab90d5020b),
and the cards are `PopChingCards` at
[`0x95bbb40c2866f792333ce74aed4ee8f36d60d9b7`](https://sepolia.basescan.org/address/0x95bbb40c2866f792333ce74aed4ee8f36d60d9b7).
The example creators are invented and their clips are made with AI; the app
says so on every one of their clips.

Against Base mainnet the same contract has been run without sending anything
(see "Check it against Base mainnet"): a real stock token, a real swap route,
the fee, and the buy failing once the creator sells.

## Built during Stocks Maxxing

Every line in this repository was written during the competition (5 Nov to
12 Dec 2026); the first commit is from 20 Nov. In order:

- **20 Nov:** the `StockUp` contract with its tests and a simulation against
  live Base state; the site; the short-video feed
- **21 Nov:** the home page, the name PopChing, the public test build on Base
  Sepolia with guest wallets and hosted videos, stock logos, example creators
- **22 Nov:** talking videos for the example creators, trial mode, analytics
  and search setup, the current look (a quiet short-video layout with
  hologram foil)
- **23 Nov:** creator records and Top callers, Follow and a Following tab, the
  contracts live on Base Sepolia, test ETH kept topped up from Coinbase's
  faucet, 72 contract tests covering every line and branch of `StockUp`, unit
  tests and browser checks for the site, and CI on every push; then nine
  more example clips, a share card for every clip and creator link, and
  collectible cards (`PopChingCards`) with a My cards page
- **24 Nov:** a security pass on both contracts (one USDC minimum buy, a
  two-step owner for mainnet) and on the site (sell routes checked, upload
  and faucet limits, security headers); the kit to deploy on Base mainnet,
  run dry against live Base (the contract on Base Sepolia is still the
  23 Nov version, so its records are kept)
- **25 Nov:** the AI studio: make a clip with an AI presenter instead of
  filming yourself, scripts written from the live price, the voice, chart,
  captions and music rendered in the browser; a guide at popching.com/guide
- **3 Dec:** finishing pass from two outside reviews: the rule up top on the
  home page, "Try with test dollars" on every empty page, a $10 amount and an
  exact "buy this much more to post" line

`git log` has the full, dated history.

## Traction

`node contracts/scripts/stats.mjs` reads the numbers straight from the chain:
calls, creators, buys, buyers, dollars and cards collected, with the project's own wallets
(the deployer, the example creators, the stand-in buyers, the guest sponsor
and the guest wallets made by the browser checks, listed in
`web/e2e/test-wallets.txt`) counted apart from everyone else's.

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

## Collectible cards

Every clip has a card. `PopChingCards` is an ERC-1155 contract beside
`StockUp`: token id is the call id. A wallet that bought through a call, or
the creator who posted it, can collect its card once, paying only gas. The
contract reads `StockUp.hasBought` to check, and never writes to `StockUp` or
holds funds. Each collect gets an edition number (the first collector holds
#1), kept with the wallet that collected even if the card is passed on.

The card's picture is the clip's share card (the clip, the stock and how it
has moved since the call), served with its metadata at
`app.popching.com/api/cards/<call id>`. In the app, Collect appears on the
receipt after a buy and beside every clip you bought through; **My cards**
shows your cards by trader, with empty places for the clips still to buy
through.

## What is in this repo

| Folder | What it is |
| --- | --- |
| `contracts/` | The `StockUp` contract, the `PopChingCards` collectible cards, their tests, and a simulation against live Base state |
| `web/` | The site: the home page, and the app (the video feed, buying, posting a clip, creator pages, selling) |
| `web/samples/` | Six example clips for the test chains, with the creators, prompts and scripts that make them in `people/` |
| `docs/` | The spec |

## Status

**No real money moves anywhere yet. Nothing is deployed to Base mainnet.**

The hosted app runs on Base Sepolia (see "The public test build" below); the
contracts there were deployed on 23 Nov 2026. It also runs on a local test
chain, and before the test build's contracts were up the hosted site ran in
trial mode (see "Trial mode"), with no chain behind it at all.

Working today, with stand-in tokens and live market prices:

- The feed: videos play by themselves, one per screen, with swipe, pause and sound,
  a Following tab for the creators you follow, and a Market tab with a board
  for every listed stock
- Posting a call with a video and a caption, with the hold check and the stamp
- Buying $5, $20 or $50 through a call, with the fee paid to the creator
- Market clips for stocks with no call, bought with no creator and no fee
- The link closing when the creator sells
- A receipt, and a way for the buyer to post their own clip
- Creator pages with each creator's record: how every stock they posted has
  moved since, measured to the price they sold at once they sold
- Top callers: creators ranked by that record, or by how many bought through them
- Following creators: a plus on the creator's picture in each clip and a
  button on their page. Follows are kept in the visitor's browser
- A "my stocks" page with selling
- On the public test network: a guest wallet made in the visitor's browser,
  given gas and $100 of test dollars by the site, so anyone can try a buy
  with no wallet app
- Hosted video storage, where the browser uploads straight to the store and
  the site checks the file against its hash before it can be played
- Trial mode: the whole loop with pretend dollars kept in the visitor's own
  browser, for a hosted site whose contracts are not up yet

Checked against Base mainnet without sending anything
(`contracts/scripts/simulate-mainnet.ts`): a real stock token, a real
KyberSwap route, the fee, delivery to the buyer, and the buy failing after the
creator sells.

Not done yet:

- The contract is not deployed to Base mainnet
- On the public test network the guest wallet has been tried end to end.
  Coinbase Wallet (Coinbase's passkey wallet, formerly Base Account) opens
  its sign-in window, but a full sign-in and buy with it needs a person and
  has not been done. A browser wallet app is offered when the browser has
  one, untested
- The example clips are made with AI. The six creators are invented, their
  pictures come from an image model, and their talking videos from a video
  model given those pictures and a script (prompts in
  `web/samples/people/people.json`). The app marks every one of their clips
  "Example clip, made with AI". The clips were checked by eye from their
  frames; nobody has yet listened to what each one says
- Paid network fees and buying with no wallet pop-up are untested. The
  Builder Code (`bc_peiycl5m`, registered on Base Dashboard) is on every
  transaction the site sends: a buy on the live test build on 23 Nov,
  [`0xdd5df163…`](https://sepolia.basescan.org/tx/0xdd5df163c8d5066f79aab539a03e190fcd8733ac2e06159af5b3ea141a4bb125),
  ends with the ERC-8021 suffix carrying it. Whether Base Dashboard counts
  test-network transactions is not documented
- Names for wallets (Base names, Farcaster)
- "Holds since" dates beside a creator's name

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

The home page is at http://localhost:3000/home. It plays the clips on the
feed, so it needs the chain running too. For the example creators it plays
small silent copies kept in `web/public/people/clips/`; after rendering an
example clip again, remake them with `pnpm previews` (needs ffmpeg).

To open it on a phone on the same network, put the computer's address in
`web/.env.local` as `DEV_ORIGINS=192.168.1.20` and open
`http://192.168.1.20:3000` on the phone. Wallet requests go through the site,
so the test chain itself stays on the computer.

Real stock tokens on Base are built into the chain itself, so a local node
cannot fork them. The local chain uses mock tokens instead, priced from the
live market.

## The public test build

The same site runs on Base Sepolia, Base's public test network, so it can be
hosted and tried by anyone. The stocks and dollars there are stand-ins, as on
the local chain. Prices are the live ones.

```sh
# 1. Wallets: put a fresh phrase in contracts/.env (see .env.example) and
#    send some Base Sepolia ETH to its first wallet. 0.01 is enough.
cd contracts

# 2. Deploy the stand-in tokens, the contract and the guest desk, post the
#    four calls and add the stand-in buyers. Writes web/src/chain/testnet.json
pnpm hardhat run scripts/dev-chain.ts --network baseSepolia

# 3. Put the four stand-in videos in the hosted video store
cd ../web
pnpm samples
```

Then host `web/` with `NEXT_PUBLIC_CHAIN=testnet`, `NEXT_PUBLIC_VIDEO_STORE=blob`
and `GUEST_SPONSOR_KEY` set (see Environment).

A visitor there can "Try as a guest". That makes a key in their own browser
and asks the site for test funds: `/api/guest` has a sponsor wallet call the
`GuestDesk` contract, which sends a little ETH for gas and mints $100 of
stand-in dollars in one transaction. A wallet that already has both gets
nothing, and the route limits how often one visitor, one wallet and everyone
together can ask. The sponsor holds test ETH only. None of this exists when
the site runs on Base.

To try all of it before paying for it, start a second local node that passes
for Base Sepolia (`REHEARSE=1 pnpm hardhat node --port 8546`), give the first
wallet a balance with `hardhat_setBalance`, and run step 2 with
`BASE_SEPOLIA_RPC=http://127.0.0.1:8546`. The site reads batches through
Multicall3, which that node lacks: copy its code there from Base Sepolia with
`hardhat_setCode`. Point the site at it with `NEXT_PUBLIC_TESTNET_RPC`.

## Trial mode

A site set to the test network (`NEXT_PUBLIC_CHAIN=testnet`) with no contract
address yet in `web/src/chain/testnet.json` runs in trial mode. Nothing in it
touches a chain, and it needs no wallet:

- The feed is the example clips, with live prices. Each carries a made-up
  history (how long ago it was posted, how much the creator holds, how many
  bought through it, and for some, that the creator has since sold), counted
  back from the present, from `history` in `web/samples/people/people.json`.
  The prices at those moments are the real ones from the hourly charts, so
  the records on creator pages and in Top callers move with the market. The
  app marks these creators as examples on every clip, on their pages and in
  Top callers. A visitor who buys through one of these clips is added to its
  buyers in their own browser.
- A visitor claims $100 of trial dollars, and can claim $100 more whenever
  they have less than $50 left.
- They buy and sell at the live price. A buy through a clip takes the same 1%
  for its creator that the contract takes.
- Holding $10 of a stock lets them post a clip of their own, and selling
  closes it: the same two rules the contract enforces.

All of it is kept in the visitor's browser (`web/src/lib/trial.ts`): what
they hold in localStorage, a clip's video in IndexedDB. Their clip is shown
to nobody else and is not uploaded, and the routes that store videos are
closed while the site is in this mode. Every screen that spends or shows
trial dollars says they are pretend.

Trial mode ends by itself: once step 2 of "The public test build" has written
the contract addresses, the same site offers the guest wallet instead.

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

On one machine the site takes the whole file, hashes it and keeps it on disk.
A hosted site cannot take a 40 MB request, so there the browser hashes the
file and uploads it straight to Vercel Blob under `incoming/<hash>`. The site
then reads it back, checks that the bytes match the hash and that it is a
video, and only then copies it to `videos/<hash>`, the one place clips play
from. An upload nobody confirms deletes itself after a day.

The fifteen example clips in `web/samples/` (people.json lists three more,
not made yet) are talking videos made by
`web/samples/people/render-videos.cjs`, which hands each creator's two
pictures and prompt to a video model on a rented machine (it costs money and
needs another project on this machine, see the file). `render.cjs` beside it
is the fallback with no such cost: a picture clip of each creator, their
selfie with a slow push-in and their words as captions. `build.cjs` holds the
creators, their lines and the prompts, and `web/samples/make/` is the older
renderer for clips with no person in them. It needs
ffmpeg and a copy of playwright-core.

## The look

Quiet, the way short-video apps are: the feed is black and the clip does the
talking. Everything off the feed (sheets, pages, the home page) is white.

- The icons beside a clip are bare and white, straight on the video.
- The stock rides along as one small dark tag above the creator's name: its
  logo, price, the day's move and a "Buy $5" chip.
- Whatever buys or makes something is hologram foil, the shine on a
  collector's card, in pink, sky, lemon and lilac. Nothing else has colour.
  The mark is a play sign cut into a tile of foil.
- The hold-to-buy button is pale foil that comes to full colour, left to
  right, while it is held.
- The tabs are a plain bar along the bottom: black under the feed, white
  elsewhere.
- A buy ends on a white sheet: the creator and you side by side in a burst
  of foil ("You and Aoi both hold NVDA"), a till sounds, and the receipt
  sits underneath. The sound can be turned off in the wallet sheet.
- A creator is shown as their initial inside a ring of colour.
- A market board draws the price as candles, with every listed stock running
  past on a tape.
- Up is green and down is red, always with an arrow.
- The lettering is Onest.

The app is in English only.

PopChing was called Stock Up while it was being built. The contract, the
repository and some names in the code still carry the old name.

## Environment

The site runs against the local chain unless told otherwise.

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_CHAIN` | `testnet` for Base Sepolia, `base` for Base mainnet. Anything else is the local chain |
| `NEXT_PUBLIC_TESTNET_RPC` | A Base Sepolia RPC URL. Defaults to the public one, with a second public one behind it |
| `GUEST_SPONSOR_KEY` | Test network only. The private key of the wallet that pays for guests. Test funds only |
| `GUEST_DRIP_ETH` | Test network only. The least ETH a guest is given for gas. Defaults to `0.0001` |
| `GUEST_MAX_PER_HOUR` | Test network only. How many wallets can be funded in an hour. Defaults to `150` |
| `NEXT_PUBLIC_STOCKUP_ADDRESS` | The deployed contract on Base |
| `NEXT_PUBLIC_BASE_RPC` | A Base RPC URL for visitors' browsers. Defaults to the public one. It is published, so never put a private key in it |
| `SERVER_RPC` | A private RPC URL (key included) for the chain the site runs on, read only by the server and tried before the public ones |
| `NEXT_PUBLIC_BUILDER_CODE` | The app's Builder Code, added to every transaction |
| `BLOCKED_COUNTRIES` | Countries that can watch but not buy or post. Defaults to `US` on Base and to none on the test chains, where nothing real is sold |
| `NEXT_PUBLIC_VIDEO_STORE` | `blob` to keep videos in Vercel Blob. Anything else keeps them on disk |
| `BLOB_READ_WRITE_TOKEN` | The Vercel Blob store's token. Vercel sets it when a store is connected |
| `VIDEO_DIR` | Where videos are kept on disk. Defaults to `web/.data/videos` |
| `DEV_ORIGINS` | Other devices allowed to load the dev site, by hostname or address |
| `NEXT_PUBLIC_SITE_URL` | The home page's address once hosted, such as `https://example.com` |
| `NEXT_PUBLIC_APP_URL` | The app's address once hosted, such as `https://app.example.com` |

One deployment serves both the home page and the app. With the last two
variables set, the home page answers at the site's own name and the app at
the `app.` name, and an app link opened on the site's name is sent on to the
app (`web/src/proxy.ts`). Point both names at the same deployment. With
neither set, the app is at `/` and the home page at `/home`.

## Licence

MIT
