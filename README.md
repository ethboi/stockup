# Stock Up

Stock clips from people who hold what they talk about.

A creator posts a short clip about a stock, with a link that buys $5 of it on
Base. The link only works while the creator's own wallet holds that stock. If
they sell, the clip says "Sold" and the link closes.

The stocks are Coinbase's tokenized stocks on Base. Buyers pay in USDC and the
stock goes straight to their own wallet.

## The three rules

1. **A creator must hold the stock.** The contract checks the creator's
   balance on every buy. Below the floor, the buy reverts.
2. **Every call is stamped.** Posting a call records the block time and the
   creator's own line on Base. Neither can be edited or removed.
3. **Every buyer gets a link.** After a buy the buyer holds the stock, so they
   can post a call of their own.

One percent of each buy goes to the creator whose link was used, in USDC, in
the same transaction. The contract takes nothing else, and the fee cannot be
changed.

## What is in this repo

| Folder | What it is |
| --- | --- |
| `contracts/` | The `StockUp` contract, its tests, and a simulation against live Base state |
| `web/` | The site: feed, clip pages, buying, posting a call, creator pages, selling |
| `docs/` | The spec |

## Status

Working today, on a local chain with stand-in tokens and live market prices:

- Posting a call, with the hold check and the stamp
- Buying $5, $20 or $50 through a call, with the fee paid to the creator
- Buying with no creator and no fee
- The link closing when the creator sells
- A receipt, and a way for the buyer to post their own call
- Creator pages and a "my stocks" page with selling
- English and Japanese

Checked against Base mainnet without sending anything
(`contracts/scripts/simulate-mainnet.ts`): a real stock token, a real
KyberSwap route, the fee, delivery to the buyer, and the buy failing after the
creator sells.

Not done yet:

- The contract is not deployed to Base
- Builder Code credit, paid network fees and buying with no wallet pop-up are
  untested
- Clip download as a video file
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

# 3. In another terminal: deploy the stand-in tokens and the contract
cd contracts
pnpm hardhat run scripts/dev-chain.ts --network localhost

# 4. The site
cd ../web
pnpm install
pnpm dev
```

Open http://localhost:3000. The site offers three test wallets: a buyer and
two creators who already hold stock and have calls posted. No browser wallet
is needed.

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

## The look

A colour manga page: black ink panel frames filled with flat colour,
screentone dots, speed lines, a sound effect, and a red seal (hanko) as the
creator's proof of holding. Every stock has one colour of its own. Red means
up and indigo means down, as on Japanese market boards.

## Environment

The site runs against the local chain unless told otherwise.

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_CHAIN` | `base` for Base mainnet. Anything else is the local chain |
| `NEXT_PUBLIC_STOCKUP_ADDRESS` | The deployed contract on Base |
| `NEXT_PUBLIC_BASE_RPC` | A Base RPC URL. Defaults to the public one |
| `NEXT_PUBLIC_BUILDER_CODE` | The app's Builder Code, added to every transaction |
| `BLOCKED_COUNTRIES` | Countries that can watch but not buy or post. Defaults to `US` |

## Licence

MIT
