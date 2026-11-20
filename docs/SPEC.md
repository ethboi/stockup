# Stock Up spec

Stock Up is a site where creators post 15-second stock clips with a buy link,
and anyone outside the US can buy $5 of that stock on Base through it. A
creator's link only works while their own wallet holds the stock.

## The idea

Influencers already tell people which stocks to buy. Stock Up gives each of
them a link that buys the stock, and shows proof that they own it themselves.

- **Creators** post a short clip about a stock they hold. The clip carries
  their name and their buy link.
- **Buyers** open the link, watch the clip and buy $5 of the stock with USDC
  on Base. The stock goes to their own wallet.

Three rules make it different from a referral link at a broker:

1. **A creator must hold the stock.** The link only works while their wallet
   holds it. If they sell, the clip says "Sold" and the link closes.
2. **Every call is stamped.** Posting a call records the time on Base, so the
   price at that moment is public. Calls can't be edited or deleted.
3. **Every buyer gets a link.** After a buy, the buyer holds the stock, so
   they can post their own call.

It is not a game, a contest or a ranking. There is no token.

## Screens

| Screen | What it shows | What you can do |
| --- | --- | --- |
| Clip page | The creator's clip, their name and seal, the price at the call and now, how many wallets bought | Watch, buy, swipe to the next clip |
| Buy sheet | Amount, roughly how much stock you get, the fee, the total | Pick $5, $20 or $50, then hold the button to buy |
| Receipt | What you bought, the fee paid, the creator's seal | Share it, or get your own link |
| Creator page | Every call a creator has made, each marked Holding or Sold | Open any call |
| Post a call | The stocks your wallet holds, three clip styles, a box for your line | Pick a stock, write one line, preview, post |
| Feed | Creators' calls, then an automatic clip for every listed stock | Swipe through, buy from any clip |
| My stocks | The listed stocks in your wallet and what they are worth | Sell back to USDC, with no fee |

## Rules and numbers

| Rule | Value |
| --- | --- |
| Buy sizes | $5 by default, or $20 or $50, paid in USDC on Base |
| Fee | 1% of the buy, all to the creator whose link was used, in the same transaction |
| Buys from automatic clips | No creator, so no fee |
| Holding floor | About $10 of the stock, both to post a call and for the link to stay open |
| What the seal shows | A size band: $10+, $100+, $1,000+ or $10,000+ |
| When a creator sells | Buys through the call revert at once. Anyone can then close the call for good |
| Reopening | The creator has to buy again and post a new call, with a new stamp |
| The stamp | The block time of the call. The price then is read from the pool's history |
| The line | Up to 140 bytes, stored on Base with the call |
| Calls per creator | One open call per stock |
| Credit | One level only. A buyer's own link credits that buyer |
| Buyer counts | Wallets, not buys. A creator's own wallet does not count |
| Stocks listed | Only stocks whose main USDC pool on Base holds $200,000 or more |
| Price protection | A buy fails if the price would be more than 1% worse than quoted |
| US visitors | Can watch, but cannot buy or post |

Splits and dividends change a stock token's share multiplier, not its balance.
The site shows prices per share and amounts in shares, using the multiplier
read from the token.

## The contract

```solidity
function postCall(address stock, uint8 style, string calldata line) external returns (uint256 callId);
function close(uint256 callId) external;
function buy(uint256 callId, uint256 usdcIn, uint256 minStockOut, bytes calldata route) external returns (uint256 stockOut);
function buyDirect(address stock, uint256 usdcIn, uint256 minStockOut, bytes calldata route) external returns (uint256 stockOut);

event CallPosted(uint256 indexed callId, address indexed creator, address indexed stock, uint8 style, string line);
event CallClosed(uint256 indexed callId, address indexed creator, address indexed stock);
event Bought(uint256 indexed callId, address indexed buyer, address indexed creator,
             address stock, uint256 usdcIn, uint256 fee, uint256 stockOut);
```

- **The hold rule lives in the contract.** `buy` checks the creator's balance
  at that moment.
- **The contract never holds stock.** The swap delivers it to the buyer.
- **Calls, lines and buyer counts are contract state.** The site reads them
  directly and needs no database.
- **Owner controls are narrow:** the list of stocks, each stock's floor, the
  swap router, and a pause. The fee is a constant. There is no upgrade path.

## How it is built

| Part | What it does | Runs on |
| --- | --- | --- |
| Site | Feed, clip pages, buy sheet, posting, creator pages | Next.js |
| Wallet | A passkey wallet first, any browser wallet second | Base Account, wagmi |
| Contract | The rules above | Solidity on Base |
| Swap | The route from USDC to the stock | KyberSwap |
| Prices and pools | Price, 24-hour change, pool size, hourly candles | DexScreener, GeckoTerminal |
| Clips | Drawn in the browser from data | HTML, CSS and SVG |

## The look

Japan is the style, not the concept.

- Black ink lines filled with flat colour, like a manga magazine cover.
  Shading is screentone dots.
- Every stock has one colour of its own: kerria yellow, sky, peach blossom,
  young bamboo or wisteria.
- The character 株 (stock) as the logo mark.
- ストックアップ (Stock Up) running down the edge of each clip.
- A round red seal as the "holds it" stamp, and 売 (sold) stamped on a closed call.
- Speed lines and one katakana sound effect per clip.
- Candlesticks drawn as ink strokes.
- Red for up and indigo for down, as on Japanese market boards, always with
  an arrow and a sign.

## Not tested yet

| Unknown | If it fails |
| --- | --- |
| Builder Code credit through the contract and a passkey wallet | No fallback. Tested first on mainnet |
| Stock Up paying the network fee | Buyers pay about a cent themselves |
| Buying with no wallet pop-up after the first buy | One wallet confirmation per buy |
| Opening inside the Base app and Farcaster feed | The link opens the website |

Settled by simulation against Base mainnet: a swap started by the contract
delivers stock straight to the buyer, and the contract can read a creator's
stock balance inside a buy.
