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
  connect: "Connect",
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
  total: "Total",
  approving: "Allowing Stock Up to spend {usd}…",
  buying: "Buying…",
  bought: "Bought",
  boughtLine: "{n} shares of {ticker} are in your wallet.",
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

  holds: "Holds {band}",
  calledAt: "Called {date} at {price}",
  calledOn: "Called {date}",
  sold: "Sold",
  soldOn: "Sold {date}",
  boughtCount: "{n} bought",
  today: "24h",
  desk: "Stock Up desk",
  moveUp: "{name} is up {x} in 24 hours.",
  moveDown: "{name} is down {x} in 24 hours.",
  quiet: "{name} trades at {price} a share, {x} on the day.",
  split: "After its split, one token of {ticker} counts as {m} shares.",

  play: "Play",
  tabYou: "For you",
  tabMarket: "Market",
  language: "Language",
  via: "Through {name}'s clip",
  direct: "Bought direct, no creator",
  viaNote: "{name} holds {band} of {ticker}. 1% of your buy goes to them.",
  receipt: "Receipt",
  paid: "Paid",
  got: "You got",
  pause: "Pause",
  marketClip: "Market clip",
  boughtShort: "{n} bought",
  boughtNone: "0 bought",
  copiedShort: "Copied",
  soundOff: "Muted",
  soundOn: "Sound",
  sinceCallPct: "{x} since the call",
  perShare: "{price} a share",
  prevClip: "Previous clip",
  nextClip: "Next clip",
  pitchTitle: "Stock tips from people who hold the stock.",
  pitchBody: "A creator's link only works while their own wallet holds the stock. If they sell, the link closes. Real stock tokens on Base, from $5.",

  pickVideo: "Video",
  yourClip: "Your clip",
  factPool: "Pool on Base",
  factVolume: "Traded in 24 hours",
  postFirst: "Hold {ticker}? Post the first clip",
  addVideo: "Add a video",
  videoHint: "Up to 60 seconds. MP4 or MOV, 40 MB at most.",
  changeVideo: "Change",
  videoTooBig: "That video is too big. The limit is 40 MB.",
  videoTooLong: "That video is too long. Keep it to 60 seconds.",
  videoBad: "That file could not be read as a video.",
  uploading: "Storing the video…",
  postFailed: "The call was not posted. Nothing was spent.",
  sellFailed: "The sale did not go through. Nothing was sold.",
  sharesCount: "{n} shares",
  statClips: "clips",
  statHolding: "holding",
  statBuyers: "buyers",

  loading: "Reading the market…",
  feedDown: "The market feed is not answering. Trying again.",
  emptyFeed: "No stocks are listed right now.",

  newTitle: "Post a call",
  newIntro: "Pick a stock you hold, add a video and a caption, and get a link that buys it.",
  newConnect: "Connect the wallet that holds your stock.",
  pickStock: "Stock",
  linePlaceholder: "Say why you hold it",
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

  noCalls: "No calls yet.",

  mineTitle: "My stocks",
  mineConnect: "Connect a wallet to see the stocks in it.",
  mineEmpty: "No listed stocks in this wallet yet.",
  usdcBalance: "USDC",
  sellAll: "Sell all",
  selling: "Selling…",
  soldFor: "Sold for {usd}",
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
  total: "合計",
  approving: "Stock Upに{usd}の支払いを許可中…",
  buying: "購入中…",
  bought: "購入しました",
  boughtLine: "{ticker} {n}株がウォレットに届きました。",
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

  holds: "{band}を保有",
  calledAt: "{date}に{price}でコール",
  calledOn: "{date}にコール",
  sold: "売却済",
  soldOn: "{date}に売却",
  boughtCount: "{n}人が購入",
  today: "24時間",
  desk: "Stock Up 編集部",
  moveUp: "{name}は24時間で{x}上昇。",
  moveDown: "{name}は24時間で{x}下落。",
  quiet: "{name}は1株{price}、前日比{x}。",
  split: "株式分割により、{ticker}のトークン1枚は{m}株に相当します。",

  play: "再生",
  tabYou: "おすすめ",
  tabMarket: "マーケット",
  language: "言語",
  via: "{name}のクリップ経由",
  direct: "直接購入(クリエイターなし)",
  viaNote: "{name}は{ticker}を{band}保有。購入額の1%が支払われます。",
  receipt: "領収書",
  paid: "お支払い",
  got: "受取",
  pause: "一時停止",
  marketClip: "マーケットクリップ",
  boughtShort: "{n}人購入",
  boughtNone: "0人購入",
  copiedShort: "コピー済",
  soundOff: "消音中",
  soundOn: "音あり",
  sinceCallPct: "コール以降 {x}",
  perShare: "1株 {price}",
  prevClip: "前のクリップ",
  nextClip: "次のクリップ",
  pitchTitle: "持っている人だけが、すすめられる。",
  pitchBody: "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却すればリンクは終了。Base上の本物の株式トークンを$5から。",

  pickVideo: "動画",
  yourClip: "あなたのクリップ",
  factPool: "Base上のプール",
  factVolume: "24時間の取引高",
  postFirst: "{ticker}を保有中なら、最初のクリップを投稿",
  addVideo: "動画を追加",
  videoHint: "60秒まで。MP4またはMOV、40MB以内。",
  changeVideo: "変更",
  videoTooBig: "動画が大きすぎます。上限は40MBです。",
  videoTooLong: "動画が長すぎます。60秒以内にしてください。",
  videoBad: "この動画ファイルは読み込めません。",
  uploading: "動画を保存中…",
  postFailed: "コールは投稿されませんでした。お支払いはありません。",
  sellFailed: "売却は成立しませんでした。",
  sharesCount: "{n}株",
  statClips: "クリップ",
  statHolding: "保有中",
  statBuyers: "購入者",

  loading: "マーケットを読み込み中…",
  feedDown: "マーケット情報を取得できません。再試行しています。",
  emptyFeed: "現在、取扱銘柄はありません。",

  newTitle: "コールを投稿",
  newIntro: "保有している銘柄を選び、動画とひとことを添えるだけ。購入リンクができます。",
  newConnect: "株を保有しているウォレットを接続してください。",
  pickStock: "銘柄",
  linePlaceholder: "保有している理由をひとこと",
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

  noCalls: "コールはまだありません。",

  mineTitle: "保有株",
  mineConnect: "ウォレットを接続すると保有株が表示されます。",
  mineEmpty: "このウォレットに取扱銘柄はまだありません。",
  usdcBalance: "USDC",
  sellAll: "すべて売却",
  selling: "売却中…",
  soldFor: "{usd}で売却しました",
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
