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
  buyShort: "Buy {usd}",
  bothHold: "You and {name} both hold {ticker}",
  keepHolding: "Keep holding…",
  amount: "Amount",
  youGet: "You get about",
  sharesOf: "{n} shares of {ticker}",
  creatorFee: "Fee to {name}",
  noFee: "Fee",
  free: "None",
  approving: "Allowing PopChing to spend {usd}…",
  buying: "Buying…",
  bought: "PopChing!",
  boughtLine: "{n} shares of {ticker} are in your wallet.",
  boughtLineTrial: "{n} shares of {ticker} are yours, in the trial.",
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
  closedOwn: "You sold, so this link is closed.",

  holds: "Holds {band}",
  calledAt: "Called {date} at {price}",
  calledOn: "Called {date}",
  sold: "Sold",
  boughtCount: "{n} bought",
  today: "24h",
  split: "After its split, one token of {ticker} counts as {m} shares.",

  play: "Play",
  tabYou: "For you",
  tabMarket: "Market",
  language: "Language",
  via: "Through {name}'s clip",
  direct: "Bought direct, no creator",
  viaNote: "{name} holds {band} of {ticker}. 1% of your buy goes to them.",
  viaNotePlain: "1% of your buy goes to {name}.",
  viaOwn: "Through your own clip",
  viaOwnNote: "It is your clip, so there is no fee.",
  receipt: "Receipt",
  buyTitle: "Buy {name}",
  atPrice: "{ticker} at {price}",
  holdToBuyUsd: "Hold to buy {usd}",
  holdHint: "Keep pressing until the button fills with colour",
  payWith: "You pay with",
  usdcOnBase: "USDC on Base",
  paid: "Paid",
  got: "You got",
  pause: "Pause",
  marketClip: "Market clip",
  boughtShort: "{n} bought",
  boughtNone: "0 bought",
  copiedShort: "Copied",
  soundOff: "Muted",
  soundOn: "Sound",
  sinceShort: "{x} since",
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
  noneHeld: "You hold none of the listed stocks yet. Buy one from the feed, then come back.",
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
  worthNow: "Worth now",
  dayMove: "{usd} ({pct}) in 24h",
  chartNote: "Last 5 days, at what you hold today",
  holdingTitle: "Holding",
  stocksCount: "{n} stocks",
  stockOne: "1 stock",
  toSpend: "USDC to spend",
  postClip: "Post a clip",
  yourClips: "Your clips",
  clipsBought: "{n} people bought through them",
  clipsBoughtOne: "1 person bought through them",
  mineConnect: "Connect a wallet to see the stocks in it.",
  mineEmpty: "You hold no listed stocks yet.",
  sellAll: "Sell all",
  selling: "Selling…",
  soldFor: "Sold for {usd}",
  browse: "Browse the feed",
  homeOpen: "Open the app",
  homeHow: "How it works",
  homeTitle1: "Watch the clip.",
  homeTitle2: "Buy the stock.",
  homeLede:
    "Short videos from people who hold the stock they talk about. One button on every clip buys $5 of it on Base.",
  homeTest: "Test build on Base's test network. The stocks and dollars are pretend, so no real money moves.",
  homeNotUs: "Anyone can watch. Buying is not available in the US.",
  homeCreators: "Hold a stock? Post a clip.",
  homeCreatorsBody: "You earn 1% of every buy made through it. $10 of the stock is enough to post.",
  homeSmall:
    "Clips are their creators' own views, not investment advice. Stock tokens can lose value. Buying is not available in the US.",
  about: "About PopChing",
  hackathon: "Built for Base's Stocks Maxxing hackathon",
  buySound: "Buy sound",
  on: "On",
  off: "Off",

  exampleClip: "Example clip, made with AI",
  guestWallet: "Try as a guest",
  browserWallet: "Browser wallet",
  guestName: "Guest",
  guestNote: "Your guest wallet is kept in this browser. It holds test funds only.",
  testDollars: "Test dollars",
  testNote: "Test network. The stocks and dollars here are pretend.",
  toSpendTest: "Test dollars to spend",
  getFunds: "Get test dollars",
  gettingFunds: "Getting your test dollars…",
  gotFunds: "{usd} of test dollars added",
  fundsFailed: "Test dollars could not be sent. Try again in a moment.",
  pitchBodyTest:
    "A creator's link only works while their own wallet holds the stock. If they sell, the link closes. This is the test build, so the stocks and dollars are pretend.",
  homeStatus: "Where it stands",
  homeStatusBody: "Built in the open for Stocks Maxxing, Base's season for apps on tokenized stocks, which runs until 5 December 2026.",
  homeSmallTest:
    "This is a test build: nothing here is real stock or real money. The clips are examples made with AI, and the people in them are not real.",

  you: "You",
  trialName: "Trial",
  trialTitle: "Trial mode",
  trialNote: "Trial mode. Prices are real. The dollars are pretend, and nothing goes on a chain.",
  trialStart: "Claim $100 of trial dollars and buy at the real prices. The dollars are pretend, and nothing goes on a chain.",
  trialClaim: "Claim $100 of trial dollars",
  trialClaimMore: "Claim $100 more",
  trialClaimWhen: "You can claim $100 more once you have less than $50 left.",
  trialClaimed: "{usd} of trial dollars added",
  trialLeft: "{usd} of trial dollars left",
  trialDollars: "Trial dollars",
  toSpendTrial: "Trial dollars to spend",
  trialKept: "Your trial is kept in this browser.",
  trialReset: "Start the trial over",
  trialResetSure: "Press again to clear your trial",
  trialClip: "Trial clip, only in this browser",
  trialPosted: "Your trial clip is in the feed",
  trialPostedHint:
    "Only this browser can see it. Its buy button works for as long as you hold {ticker}. Sell, and it closes.",
  trialPostNote: "In trial mode your clip stays in this browser. It is not posted anywhere.",
  pitchBodyTrial:
    "A creator's link only works while their own wallet holds the stock. If they sell, the link closes. This is trial mode: the dollars are pretend and nothing goes on a chain.",
  homeTrial: "Open in trial mode: pretend dollars at real prices. No real money moves.",

  homeFeed: "On the feed now",
  homeFeedExamples: "Example clips, made with AI. The people in them are not real.",
  homeTryHold: "Hold to buy",
  homeTryHoldBody: "Press and hold. $5 of the stock goes to your own wallet.",
  homeTryHoldNote: "A demo. Nothing is bought on this page.",
  homeTrySell: "Sell, and the button closes",
  homeTrySellBody: "A clip's button only works while its creator holds the stock. Base checks at every buy.",
  homeTrySwitch: "{name} sells",
  homeStageTrial: "Trial mode",
  homeStageTest: "Base test network",
  homeStageBase: "Base",
  homeStageNow: "Now",
  // Rankings and records
  top: "Top",
  profile: "Profile",
  topTitle: "Top callers",
  topLede: "Ranked by how each creator's stocks have moved since they posted. A clip whose creator sold counts at the price they sold at.",
  sortMove: "Best picks",
  sortBuyers: "Most bought",
  upOf: "{up} of {n} up",
  bestPick: "Best {ticker} {x}",
  avgSince: "average since posting",
  tooNew: "Too new to count",
  clipsCount: "{n} clips",
  clipOne: "1 clip",
  buyersCount: "{n} buyers",
  exampleNote: "These are example creators. Their clips are made with AI and their history is made up.",
  profileNone: "Your own page shows up here once you post a clip.",
} as const;

type Key = keyof typeof en;

const ja: Record<Key, string> = {
  feed: "フィード",
  post: "投稿する",
  mine: "保有株",
  connect: "ウォレット接続",
  disconnect: "接続を解除",
  chooseWallet: "ウォレットを選択",

  buyOf: "{ticker}を{usd}分購入",
  buyShort: "{usd}分購入",
  bothHold: "あなたも{name}も{ticker}を保有中",
  keepHolding: "そのまま押し続けて…",
  amount: "金額",
  youGet: "受け取る数量（目安）",
  sharesOf: "{ticker} {n}株",
  creatorFee: "{name}への手数料",
  noFee: "手数料",
  free: "なし",
  approving: "PopChingに{usd}の支払いを許可中…",
  buying: "購入中…",
  bought: "PopChing!",
  boughtLine: "{ticker} {n}株がウォレットに届きました。",
  boughtLineTrial: "お試しモードで{ticker} {n}株を購入しました。",
  share: "シェア",
  copied: "リンクをコピーしました",
  ownLink: "自分のリンクを作る",
  ownLinkHint: "{ticker}を保有中なので、あなたも動画を投稿できます。",
  done: "閉じる",
  tryAgain: "もう一度試す",
  needUsdc: "このウォレットのUSDC残高は{have}です。購入には{need}必要です。",
  rejected: "ウォレットでキャンセルされました。",
  failed: "購入できませんでした。料金はかかっていません。",
  notHere: "お住まいの地域では購入できません。閲覧はできます。",
  closedLink: "クリエイターが売却したため、このリンクは無効になりました。",
  closedOwn: "売却済みのため、このリンクは無効になりました。",

  holds: "{band}を保有",
  calledAt: "{date}に{price}で投稿",
  calledOn: "{date}に投稿",
  sold: "売却済み",
  boughtCount: "{n}人が購入",
  today: "24時間",
  split: "株式分割により、{ticker}のトークン1枚は{m}株に相当します。",

  play: "再生",
  tabYou: "おすすめ",
  tabMarket: "マーケット",
  language: "言語",
  via: "{name}の動画から",
  direct: "直接購入（クリエイターなし）",
  viaNote: "{name}は{ticker}を{band}保有中。購入額の1%が{name}に入ります。",
  viaNotePlain: "購入額の1%が{name}に支払われます。",
  viaOwn: "自分の動画から",
  viaOwnNote: "自分の動画なので、手数料はかかりません。",
  receipt: "購入明細",
  buyTitle: "{name}を購入",
  atPrice: "{ticker} {price}",
  holdToBuyUsd: "長押しで{usd}購入",
  holdHint: "ボタンの色がいっぱいになるまで押し続けてください",
  payWith: "支払い方法",
  usdcOnBase: "Base上のUSDC",
  paid: "支払額",
  got: "受取数量",
  pause: "一時停止",
  marketClip: "マーケット動画",
  boughtShort: "{n}人購入",
  boughtNone: "購入者なし",
  copiedShort: "コピー済み",
  soundOff: "ミュート中",
  soundOn: "サウンドオン",
  sinceShort: "投稿後 {x}",
  prevClip: "前の動画",
  nextClip: "次の動画",
  pitchTitle: "持っている人だけが、推せる。",
  pitchBody: "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却するとリンクは無効に。Base上の本物の株式トークンを5ドルから。",

  pickVideo: "動画",
  yourClip: "あなたの動画",
  factPool: "Base上のプール",
  factVolume: "24時間の取引高",
  postFirst: "{ticker}を保有中なら、最初の動画を投稿しましょう",
  addVideo: "動画を追加",
  videoHint: "60秒まで。MP4またはMOV、40MB以内。",
  changeVideo: "変更",
  videoTooBig: "動画が大きすぎます。上限は40MBです。",
  videoTooLong: "動画が長すぎます。60秒以内にしてください。",
  videoBad: "このファイルは動画として読み込めませんでした。",
  uploading: "動画をアップロード中…",
  postFailed: "投稿できませんでした。料金はかかっていません。",
  sellFailed: "売却できませんでした。保有株はそのままです。",
  sharesCount: "{n}株",
  statClips: "動画",
  statHolding: "保有中",
  statBuyers: "購入者",

  loading: "マーケットを読み込み中…",
  feedDown: "マーケット情報を取得できません。再試行しています。",
  emptyFeed: "現在、取扱銘柄はありません。",

  newTitle: "動画を投稿",
  newIntro: "保有している銘柄を選び、動画とひとことを添えるだけ。購入リンクができます。",
  newConnect: "株を保有しているウォレットを接続してください。",
  pickStock: "銘柄",
  linePlaceholder: "保有している理由をひとこと",
  lineLeft: "残り{n}",
  lineOver: "{n}オーバー",
  needHold: "{usd}以上保有すると投稿できます",
  alreadyOpen: "公開中の動画がすでにあります",
  noneHeld: "取扱銘柄をまだ保有していません。フィードで購入してから戻ってきてください。",
  postCall: "投稿する",
  posting: "投稿中…",
  posted: "動画を公開しました",
  postedHint: "リンクをシェアしましょう。{ticker}を保有している間だけ有効です。",
  viewClip: "動画を見る",
  copyLink: "リンクをコピー",
  shareX: "Xに投稿",
  cantEdit: "投稿した動画は編集も削除もできません。",

  noCalls: "まだ投稿はありません。",

  mineTitle: "保有株",
  worthNow: "現在の評価額",
  dayMove: "24時間で {usd} ({pct})",
  chartNote: "直近5日間（現在の保有数で計算）",
  holdingTitle: "保有中",
  stocksCount: "{n}銘柄",
  stockOne: "1銘柄",
  toSpend: "使えるUSDC",
  postClip: "動画を投稿",
  yourClips: "あなたの動画",
  clipsBought: "{n}人があなたの動画から購入",
  clipsBoughtOne: "1人があなたの動画から購入",
  mineConnect: "ウォレットを接続すると保有株が表示されます。",
  mineEmpty: "取扱銘柄はまだ保有していません。",
  sellAll: "すべて売却",
  selling: "売却中…",
  soldFor: "{usd}で売却しました",
  browse: "フィードを見る",
  homeOpen: "アプリを開く",
  homeHow: "しくみ",
  homeTitle1: "動画を見る。",
  homeTitle2: "株を買う。",
  homeLede:
    "自分が持っている株について語る人たちのショート動画。どの動画にも、その株をBaseで5ドル分買えるボタンが付いています。",
  homeTest: "Baseのテストネットワークで動くテスト版です。株もドルも本物ではなく、実際のお金は動きません。",
  homeNotUs: "視聴はどなたでもできます。米国からは購入できません。",
  homeCreators: "株を持っていますか？動画を投稿しましょう。",
  homeCreatorsBody: "あなたの動画を通じた購入ごとに1%を受け取れます。その株を10ドル分持っていれば投稿できます。",
  homeSmall: "動画は投稿者個人の見解であり、投資助言ではありません。株式トークンは値下がりすることがあります。米国からは購入できません。",
  about: "PopChingについて",
  hackathon: "BaseのStocks Maxxingハッカソンのために作りました",
  buySound: "購入時の効果音",
  on: "オン",
  off: "オフ",

  exampleClip: "サンプル動画（AI生成）",
  guestWallet: "ゲストで試す",
  browserWallet: "ブラウザウォレット",
  guestName: "ゲスト",
  guestNote: "ゲストウォレットはこのブラウザに保存されます。入っているのはテスト用の資金だけです。",
  testDollars: "テスト用ドル",
  testNote: "テストネットワークです。ここの株とドルは本物ではありません。",
  toSpendTest: "使えるテスト用ドル",
  getFunds: "テスト用ドルを受け取る",
  gettingFunds: "テスト用ドルを準備中…",
  gotFunds: "テスト用ドル{usd}を追加しました",
  fundsFailed: "テスト用ドルを送れませんでした。少し待ってからもう一度お試しください。",
  pitchBodyTest:
    "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却するとリンクは無効に。これはテスト版なので、株もドルも本物ではありません。",
  homeStatus: "現在の状況",
  homeStatusBody: "Baseのトークン化株式アプリの企画「Stocks Maxxing」(2026年12月5日まで)に向けて、公開しながら開発しています。",
  homeSmallTest:
    "これはテスト版で、本物の株もお金も扱っていません。動画はAIで作成したサンプルで、登場する人物は実在しません。",

  you: "あなた",
  trialName: "お試し",
  trialTitle: "お試しモード",
  trialNote: "お試しモードです。価格は本物ですが、ドルは架空のもので、チェーンには何も記録されません。",
  trialStart: "お試し用の100ドルを受け取って、実際の価格で買ってみましょう。ドルは架空で、チェーンには何も記録されません。",
  trialClaim: "お試し用の100ドルを受け取る",
  trialClaimMore: "さらに100ドル受け取る",
  trialClaimWhen: "残りが50ドル未満になると、さらに100ドル受け取れます。",
  trialClaimed: "お試し用ドル{usd}を追加しました",
  trialLeft: "お試し用ドルの残り {usd}",
  trialDollars: "お試し用ドル",
  toSpendTrial: "使えるお試し用ドル",
  trialKept: "お試しの内容はこのブラウザに保存されます。",
  trialReset: "お試しを最初からやり直す",
  trialResetSure: "もう一度押すとお試しを消去します",
  trialClip: "お試し動画（このブラウザでのみ表示）",
  trialPosted: "お試し動画をフィードに追加しました",
  trialPostedHint:
    "このブラウザでだけ見られます。{ticker}を保有している間は購入ボタンが使え、売却すると使えなくなります。",
  trialPostNote: "お試しモードでは、動画はこのブラウザ内にだけ保存され、どこにも投稿されません。",
  pitchBodyTrial:
    "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却するとリンクは無効に。いまはお試しモードなので、ドルは架空で、チェーンには何も記録されません。",
  homeTrial: "お試しモードで公開中。架空のドルを使って、本物の価格で売買できます。実際のお金は動きません。",

  homeFeed: "いまのフィード",
  homeFeedExamples: "AIで作成したサンプル動画です。登場する人物は実在しません。",
  homeTryHold: "長押しで購入",
  homeTryHoldBody: "ボタンを長押しすると、5ドル分の株が自分のウォレットに届きます。",
  homeTryHoldNote: "デモです。このページでは何も購入されません。",
  homeTrySell: "売ったら、ボタンは使えなくなる",
  homeTrySellBody: "購入ボタンが使えるのは、クリエイターがその株を保有している間だけ。購入のたびにBaseで確認されます。",
  homeTrySwitch: "{name}が売却",
  homeStageTrial: "お試し",
  homeStageTest: "テストネット",
  homeStageBase: "Base",
  homeStageNow: "いまここ",
  top: "ランキング",
  profile: "プロフィール",
  topTitle: "トップクリエイター",
  topLede: "投稿してから株価がどれだけ動いたかで順位をつけています。クリエイターが売却した動画は、売却時の価格で計算します。",
  sortMove: "成績順",
  sortBuyers: "購入者数順",
  upOf: "{n}本中{up}本が上昇",
  bestPick: "ベスト {ticker} {x}",
  avgSince: "投稿後の平均",
  tooNew: "まだ集計できません",
  clipsCount: "動画{n}本",
  clipOne: "動画1本",
  buyersCount: "購入者{n}人",
  exampleNote: "例として作ったクリエイターです。動画はAIで作成し、成績は架空のものです。",
  profileNone: "動画を投稿すると、ここにあなたのページが表示されます。",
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
