# PopChing spec

PopChing is a short-video feed where creators post clips about stocks they
hold, each with a buy button, and anyone outside the US can buy $5 of that
stock on Base through it. A creator's link only works while their own wallet
holds the stock.

## The idea

Influencers already tell people which stocks to buy. PopChing gives each of
them a video with a button that buys the stock, and shows proof that they own
it themselves.

- **Creators** post a short video about a stock they hold. The clip carries
  their name, their holding band and their buy link.
- **Buyers** open the link, watch the clip and buy $5 of the stock with USDC
  on Base. The stock goes to their own wallet.

Three rules make it different from a referral link at a broker:

1. **A creator must hold the stock.** The link only works while their wallet
   holds it. If they sell, the clip is stamped "Sold" and the link closes.
2. **Every call is stamped.** Posting a call records the time on Base, so the
   price at that moment is public. Calls can't be edited or deleted.
3. **Every buyer gets a link.** After a buy, the buyer holds the stock, so
   they can post their own clip.

It is not a game, a contest or a ranking. There is no token.

## Screens

| Screen | What it shows | What you can do |
| --- | --- | --- |
| Feed | One clip per screen. "For you" is creators' videos with a market board after every second one. "Market" is a board for every listed stock | Swipe, pause, turn sound on, share, buy |
| A creator's clip | Their video, their name and holding band, their caption, the stock's price now and since the call, how many wallets bought | Buy, open the creator's page |
| Market board | A stock with no video: its price, the day's move, five days of candles, the pool size, and a tape of every listed stock | Buy with no fee, or post the first clip |
| Buy sheet | Whose clip the buy goes through, the amount, roughly how much stock you get, the fee | Pick $5, $20 or $50, then hold the button to buy |
| Receipt | A ticket: what you bought, what you paid, the fee, and whose clip it went through | Share it, or get your own link |
| Post a call | The stocks your wallet holds, a video, a caption | Pick a stock, add a video, write a caption, post |
| Creator page | Every clip a creator has posted, each marked sold or not, and their counts | Open any clip |
| My stocks | What the listed stocks in your wallet are worth now and over five days, and your USDC | Sell back to USDC with no fee, or post a clip for a stock you hold |
| Home page | Outside the app, at the site's own name: what PopChing is in one screen, with the feed's top clip playing in a phone. Under it, few words: live prices running past, the clips on the feed playing side by side, the hold-to-buy button and the sell rule to try by hand, what a creator earns, and where the build stands | Open the app, or go straight to posting a clip |

## Rules and numbers

| Rule | Value |
| --- | --- |
| Buy sizes | $5 by default, or $20 or $50, paid in USDC on Base |
| Fee | 1% of the buy, all to the creator whose link was used, in the same transaction |
| Buys from market clips | No creator, so no fee |
| Holding floor | About $10 of the stock, both to post a call and for the link to stay open |
| What the holding tag shows | A size band: $10+, $100+, $1,000+ or $10,000+ |
| When a creator sells | Buys through the call revert at once. Anyone can then close the call for good |
| Reopening | The creator has to buy again and post a new call, with a new stamp |
| The stamp | The block time of the call. The price then is read from the pool's history |
| The caption | Up to 140 bytes, stored on Base with the call |
| The video | Up to 60 seconds and 40 MB. Its SHA-256 hash is stored on Base with the call |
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
function postCall(address stock, bytes32 video, string calldata line) external returns (uint256 callId);
function close(uint256 callId) external;
function buy(uint256 callId, uint256 usdcIn, uint256 minStockOut, bytes calldata route) external returns (uint256 stockOut);
function buyDirect(address stock, uint256 usdcIn, uint256 minStockOut, bytes calldata route) external returns (uint256 stockOut);

event CallPosted(uint256 indexed callId, address indexed creator, address indexed stock, bytes32 video, string line);
event CallClosed(uint256 indexed callId, address indexed creator, address indexed stock);
event Bought(uint256 indexed callId, address indexed buyer, address indexed creator,
             address stock, uint256 usdcIn, uint256 fee, uint256 stockOut);
```

- **The hold rule lives in the contract.** `buy` checks the creator's balance
  at that moment.
- **The contract never holds stock.** The swap delivers it to the buyer.
- **Calls, captions, video hashes and buyer counts are contract state.** The
  site reads them directly and needs no database.
- **A video cannot be swapped.** The file is kept off chain under its hash.
  A different file has a different hash, and no call points at it.
- **Owner controls are narrow:** the list of stocks, each stock's floor, the
  swap router, and a pause. The fee is a constant. There is no upgrade path.

## How it is built

| Part | What it does | Runs on |
| --- | --- | --- |
| Site | The feed, buy sheet, posting, creator pages | Next.js |
| Wallet | A passkey wallet first, any browser wallet second | Base Account, wagmi |
| Contract | The rules above | Solidity on Base |
| Swap | The route from USDC to the stock | KyberSwap |
| Prices and pools | Price, 24-hour change, pool size, hourly candles | DexScreener, GeckoTerminal |
| Videos | Stored under their hash, played in the feed | The local disk on one machine. Vercel Blob once hosted |
| Market clips | Drawn in the browser from price data | HTML, CSS and SVG |

It is built and tested on a local chain first, with stand-in tokens and a
stand-in swap router. Nothing is deployed to Base mainnet yet.

The second step is a public test build on Base Sepolia, with the same
stand-ins, so the site can be hosted and tried by anyone before real money is
involved. There a visitor can open a guest wallet: a key made in their own
browser, which the site gives a little gas and $100 of test dollars. The
guest wallet and the test dollars exist on the test network only.

Before that build's contracts are up, the hosted site runs in trial mode: the
same screens with no chain behind them. A visitor claims $100 of pretend
dollars, buys and sells at the live prices, and can post a clip that only
their own browser sees. It keeps the contract's rules (the creator's 1%, $10
held to post, selling closes the clip) so the app can be tried end to end,
and it says on every screen that the dollars are pretend.

## The look

Quiet, like the short-video apps people already know, with hologram foil as
its one colour. Chosen 2026-11-22 over three louder looks (stickers, colour
block, holo cards); the lucky cat it replaced was dropped as "not cool".

- The feed is black. The icons beside a clip are bare and white, straight on
  the video, and the stock rides along as one small dark tag above the
  creator's name, with a "Buy $5" chip of foil on it.
- Sheets, pages and the home page are white.
- Whatever buys or makes something is foil: pink, sky, lemon and lilac.
  Nothing else has colour apart from up and down.
- The hold-to-buy button is pale foil that comes to full colour, left to
  right, while it is held.
- A buy ends on a white sheet: the creator and you side by side in a burst
  of foil, a till's sound, and the receipt underneath.
- A creator is shown as their initial inside a ring of colour, the same ring
  on every screen.
- A market board draws the price as candles, and a tape of every listed
  stock runs across it.
- Green for up and red for down, always with an arrow and a sign.
- No Japanese lettering in the look. Japanese is one of the app's two
  languages.

## Not tested yet

| Unknown | If it fails |
| --- | --- |
| Builder Code credit through the contract and a passkey wallet | No fallback. Tested first on mainnet |
| PopChing paying the network fee | Buyers pay about a cent themselves |
| Buying with no wallet pop-up after the first buy | One wallet confirmation per buy |
| Opening inside the Base app and Farcaster feed | The link opens the website |
| Video on a real iPhone and a real Android phone | Checked in desktop Chromium only so far |

Settled by simulation against Base mainnet: a swap started by the contract
delivers stock straight to the buyer, and the contract can read a creator's
stock balance inside a buy.
