"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type Lang = "en" | "ja";

const en = {
  feed: "Feed",
  post: "Post a call",
  mine: "My stocks",
  connect: "Connect wallet",
  disconnect: "Disconnect",
  chooseWallet: "Choose a wallet",

  buyOf: "Buy {usd} of {ticker}",
  holdToBuy: "Hold to buy",
  keepHolding: "Keep holding…",
  amount: "Amount",
  youGet: "You get about",
  sharesOf: "{n} shares of {ticker}",
  creatorFee: "Fee to {name}",
  noFee: "Fee",
  free: "None",
  networkFee: "Network fee",
  total: "Total",
  approving: "Allowing Stock Up to spend {usd}…",
  buying: "Buying…",
  bought: "Bought",
  boughtLine: "{n} shares of {ticker} are in your wallet.",
  feeLine: "{fee} of your {usd} went to {name}.",
  share: "Share",
  copied: "Link copied",
  ownLink: "Get your own link",
  ownLinkHint: "You hold {ticker} now, so you can post a call for it.",
  done: "Done",
  tryAgain: "Try again",
  needUsdc: "This wallet has {have} of USDC. The buy needs {need}.",
  rejected: "The wallet turned the request down.",
  failed: "The buy did not go through. Nothing was spent.",
  notHere: "Buying is not available where you are. You can still watch.",
  closedLink: "The creator sold, so this link is closed.",

  holdsSince: "Holds since {date}",
  holds: "Holds {band}",
  calledAt: "Called {date} at {price}",
  calledOn: "Called {date}",
  callPrice: "at the call",
  sold: "Sold",
  soldOn: "Sold {date}",
  postedAt: "posted at",
  now: "now",
  boughtCount: "{n} bought",
  boughtCountOne: "1 bought",
  noneBought: "Be the first to buy",
  today: "24 hours",
  desk: "Stock Up desk",
  moveUp: "{name} is up {x} in 24 hours.",
  moveDown: "{name} is down {x} in 24 hours.",
  quiet: "{name} trades at {price} a share, {x} on the day.",
  split: "After its split, one token of {ticker} counts as {m} shares.",
  poolLine: "It trades on Base against a {pool} pool.",
  styleHold: "Holding",
  styleEarnings: "Earnings",
  styleNews: "News",

  loading: "Reading the market…",
  feedDown: "The market feed is not answering. Trying again.",
  emptyFeed: "No stocks are listed right now.",

  newTitle: "Post a call",
  newIntro: "Pick a stock you hold, add one line, and get a link that buys it.",
  newConnect: "Connect the wallet that holds your stock.",
  pickStock: "Stock",
  pickStyle: "Clip",
  yourLine: "Your line",
  linePlaceholder: "Why do you hold it?",
  lineLeft: "{n} left",
  lineOver: "{n} over",
  needHold: "Hold {usd} or more to post",
  alreadyOpen: "You already have an open call",
  noneHeld: "This wallet holds none of the listed stocks. Buy one from the feed, then come back.",
  postCall: "Post the call",
  posting: "Posting…",
  posted: "Your call is live",
  postedHint: "Share the link. It works for as long as you hold {ticker}.",
  viewClip: "Open the clip",
  copyLink: "Copy link",
  shareX: "Post on X",
  cantEdit: "A call cannot be edited or removed once it is posted.",

  creatorTitle: "Calls by {name}",
  creatorBuyers: "{n} wallets bought through them",
  creatorBuyersOne: "1 wallet bought through them",
  holding: "Holding",
  noCalls: "No calls yet.",
  sinceCall: "since the call",

  mineTitle: "My stocks",
  mineConnect: "Connect a wallet to see the stocks in it.",
  mineEmpty: "No listed stocks in this wallet yet.",
  usdcBalance: "USDC",
  sellAll: "Sell all",
  selling: "Selling…",
  soldFor: "Sold for {usd}",
  worth: "worth {usd}",
  browse: "Browse the feed",
} as const;

type Key = keyof typeof en;

const ja: Record<Key, string> = {
  feed: "フィード",
  post: "コールを投稿",
  mine: "保有株",
  connect: "接続",
  disconnect: "接続を解除",
  chooseWallet: "ウォレットを選ぶ",

  buyOf: "{ticker}を{usd}買う",
  holdToBuy: "長押しで購入",
  keepHolding: "そのまま長押し…",
  amount: "金額",
  youGet: "受け取る数量(目安)",
  sharesOf: "{ticker} {n}株",
  creatorFee: "{name}への手数料",
  noFee: "手数料",
  free: "なし",
  networkFee: "ネットワーク手数料",
  total: "合計",
  approving: "Stock Upに{usd}の支払いを許可中…",
  buying: "購入中…",
  bought: "購入しました",
  boughtLine: "{ticker} {n}株がウォレットに届きました。",
  feeLine: "{usd}のうち{fee}が{name}に支払われました。",
  share: "シェア",
  copied: "リンクをコピーしました",
  ownLink: "自分のリンクを作る",
  ownLinkHint: "{ticker}を保有したので、コールを投稿できます。",
  done: "閉じる",
  tryAgain: "もう一度",
  needUsdc: "このウォレットのUSDCは{have}です。購入には{need}が必要です。",
  rejected: "ウォレットでリクエストが拒否されました。",
  failed: "購入は成立しませんでした。お支払いはありません。",
  notHere: "お住まいの地域では購入できません。閲覧はできます。",
  closedLink: "投稿者が売却したため、このリンクは終了しました。",

  holdsSince: "{date}から保有",
  holds: "{band}を保有",
  calledAt: "{date}に{price}でコール",
  calledOn: "{date}にコール",
  callPrice: "コール時",
  sold: "売却済",
  soldOn: "{date}に売却",
  postedAt: "投稿時",
  now: "現在",
  boughtCount: "{n}人が購入",
  boughtCountOne: "1人が購入",
  noneBought: "最初の購入者になろう",
  today: "24時間",
  desk: "Stock Up 編集部",
  moveUp: "{name}は24時間で{x}上昇。",
  moveDown: "{name}は24時間で{x}下落。",
  quiet: "{name}は1株{price}、前日比{x}。",
  split: "株式分割により、{ticker}のトークン1枚は{m}株に相当します。",
  poolLine: "Base上の{pool}のプールで取引されています。",
  styleHold: "保有中",
  styleEarnings: "決算",
  styleNews: "ニュース",

  loading: "マーケットを読み込み中…",
  feedDown: "マーケット情報を取得できません。再試行しています。",
  emptyFeed: "現在、取扱銘柄はありません。",

  newTitle: "コールを投稿",
  newIntro: "保有している銘柄を選び、一言そえるだけ。購入リンクができます。",
  newConnect: "株を保有しているウォレットを接続してください。",
  pickStock: "銘柄",
  pickStyle: "クリップ",
  yourLine: "ひとこと",
  linePlaceholder: "なぜ保有していますか?",
  lineLeft: "残り{n}",
  lineOver: "{n}オーバー",
  needHold: "{usd}以上の保有で投稿可",
  alreadyOpen: "投稿中のコールがあります",
  noneHeld: "このウォレットには取扱銘柄がありません。フィードで購入してから戻ってきてください。",
  postCall: "コールを投稿する",
  posting: "投稿中…",
  posted: "コールを公開しました",
  postedHint: "リンクをシェアしましょう。{ticker}を保有している間だけ有効です。",
  viewClip: "クリップを開く",
  copyLink: "リンクをコピー",
  shareX: "Xに投稿",
  cantEdit: "投稿したコールは編集も削除もできません。",

  creatorTitle: "{name}のコール",
  creatorBuyers: "{n}のウォレットがこの人経由で購入",
  creatorBuyersOne: "1つのウォレットがこの人経由で購入",
  holding: "保有中",
  noCalls: "コールはまだありません。",
  sinceCall: "コール以降",

  mineTitle: "保有株",
  mineConnect: "ウォレットを接続すると保有株が表示されます。",
  mineEmpty: "このウォレットに取扱銘柄はまだありません。",
  usdcBalance: "USDC",
  sellAll: "すべて売却",
  selling: "売却中…",
  soldFor: "{usd}で売却しました",
  worth: "評価額 {usd}",
  browse: "フィードを見る",
};

const dictionaries: Record<Lang, Record<Key, string>> = { en, ja };

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

type Ctx = { lang: Lang; setLang: (lang: Lang) => void; t: Translate };

const LangContext = createContext<Ctx | null>(null);

const STORAGE_KEY = "stockup.lang";

// The language lives outside React so the server render, the first client
// render and every later render can each be given the right answer: English
// until the page has hydrated, then the visitor's own choice.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function readLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "ja" || saved === "en") return saved;
  } catch {}
  return navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
}

export function LangProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore<Lang>(subscribe, readLang, () => "en");

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    listeners.forEach((listener) => listener());
  }, []);

  const t = useCallback<Translate>(
    (key, vars) => {
      let text: string = dictionaries[lang][key];
      if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
      return text;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): Ctx {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang needs LangProvider");
  return ctx;
}
