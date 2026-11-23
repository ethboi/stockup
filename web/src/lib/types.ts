/** One candle: [unix seconds, open, high, low, close]. */
export type Candle = [number, number, number, number, number];

export type StockView = {
  ticker: string;
  name: string;
  ja: string;
  /** Token address on the chain the site runs against. */
  token: `0x${string}`;
  price: number;
  /** 24-hour change, in percent. */
  change: number;
  /** Size of the main USDC pool on Base, in dollars. */
  pool: number;
  volume: number;
  /**
   * Shares per token. Splits and dividends change this number instead of
   * the token balance, so 1 token of a stock that split 8 for 1 is 8 shares.
   * `price` is per token; divide by this for the price of one share.
   */
  multiplier: number;
};

/** How much of a stock a creator holds, shown as a band rather than a figure. */
export type Band = 0 | 10 | 100 | 1000 | 10000;

export type CallView = {
  id: number;
  creator: `0x${string}`;
  ticker: string;
  /** Unix seconds when the call landed on chain: the stamp. 0 for an example clip that is on no chain. */
  postedAt: number;
  /** Unix seconds when the call was closed, or 0. */
  closedAt: number;
  /** Where the creator's video plays from, or null for a call with no video. */
  video: string | null;
  line: string;
  /** Wallets that bought through this call, creator excluded. */
  buyers: number;
  /** Wallets that bought through any of this creator's calls. */
  creatorBuyers: number;
  /** Token price when the call was posted, or null if the charts do not reach back that far. */
  calledPrice: number | null;
  /** Token price when the creator sold and the call closed, or null while it is open. */
  closedPrice: number | null;
  /** A buy through this call would go through right now. */
  open: boolean;
  band: Band;
};

export type Feed = {
  stocks: StockView[];
  calls: CallView[];
  /** False when the visitor's country may not buy. */
  canBuy: boolean;
  at: number;
};

export type BuyQuote = {
  /** USDC the buyer pays, fee included, in 6-decimal units. */
  usdcIn: string;
  fee: string;
  /** Stock the buyer should receive, in 8-decimal units. */
  estStockOut: string;
  minStockOut: string;
  /** Calldata for the swap router. */
  route: `0x${string}`;
  price: number;
};

export type SellQuote = {
  stockIn: string;
  estUsdcOut: string;
  router: `0x${string}`;
  route: `0x${string}`;
  price: number;
};
