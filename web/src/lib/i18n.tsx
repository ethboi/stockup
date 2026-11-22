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
  holdHint: "Keep pressing until the button lights up",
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
    "Short videos from people who hold the stock they talk about. Every clip has a button that buys $5 of it on Base. If the creator sells, the button stops working.",
  homeTest: "Test build on Base's test network. The stocks and dollars are pretend, so no real money moves.",
  homeNotUs: "Anyone can watch. Buying is not available in the US.",
  homeStep1: "Watch",
  homeStep1Body:
    "A creator talks about a stock they hold. The clip shows how much they hold and the price when they posted.",
  homeStep2: "Buy from $5",
  homeStep2Body: "Press and hold to buy $5, $20 or $50 with USDC on Base. The stock goes to your own wallet.",
  homeStep3: "Post your own",
  homeStep3Body: "Once you hold a stock, you can post a clip about it with your own buy button.",
  homeRulesTitle: "What keeps a clip honest",
  homeRule1: "The creator has to hold it",
  homeRule1Body:
    "A buy button works only while the creator's wallet holds the stock. It is checked on Base at every buy.",
  homeRule2: "Selling shows",
  homeRule2Body: "If the creator sells, the clip is marked Sold and its button closes.",
  homeRule3: "Every clip is dated",
  homeRule3Body:
    "Posting records the time on Base. The price then and the move since are on the clip, and it can't be edited or deleted.",
  homeCreators: "Hold a stock? Post a clip.",
  homeCreatorsBody:
    "You earn 1% of every buy made through your clip, paid to your wallet at once. You need about $10 of the stock to post.",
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
  homeStatusBody:
    "PopChing is being built in the open for Stocks Maxxing, Base's season for apps on tokenized stocks. It runs until 5 December 2026.",
  homeNow: "Today",
  homeNowBody:
    "The test build is live on Base's test network. Open it as a guest and you get $100 of pretend dollars to buy pretend stock with. Prices are the real ones.",
  homeNowSoon:
    "The app is open in trial mode. Claim $100 of pretend dollars, buy at the real prices and post a clip of your own. The trial runs in your browser, so nothing in it is on a chain yet.",
  homeNext: "Next",
  homeNextBody: "The same contract on Base, with real stock tokens and real buys from $5.",
  homeNextSoon:
    "The contract on Base's test network, then on Base itself, with real stock tokens and real buys from $5.",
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
  keepHolding: "そのまま長押し…",
  amount: "金額",
  youGet: "受け取る数量(目安)",
  sharesOf: "{ticker} {n}株",
  creatorFee: "{name}への手数料",
  noFee: "手数料",
  free: "なし",
  approving: "PopChingに{usd}の支払いを許可中…",
  buying: "購入中…",
  bought: "PopChing!",
  boughtLine: "{ticker} {n}株がウォレットに届きました。",
  boughtLineTrial: "{ticker} {n}株を、お試しで購入しました。",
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
  closedOwn: "売却したため、このリンクは終了しました。",

  holds: "{band}を保有",
  calledAt: "{date}に{price}でコール",
  calledOn: "{date}にコール",
  sold: "売却済",
  boughtCount: "{n}人が購入",
  today: "24時間",
  split: "株式分割により、{ticker}のトークン1枚は{m}株に相当します。",

  play: "再生",
  tabYou: "おすすめ",
  tabMarket: "マーケット",
  language: "言語",
  via: "{name}のクリップ経由",
  direct: "直接購入(クリエイターなし)",
  viaNote: "{name}は{ticker}を{band}保有。購入額の1%が支払われます。",
  viaNotePlain: "購入額の1%が{name}に支払われます。",
  viaOwn: "自分のクリップ経由",
  viaOwnNote: "自分のクリップなので、手数料はかかりません。",
  receipt: "購入明細",
  buyTitle: "{name}を買う",
  atPrice: "{ticker} {price}",
  holdToBuyUsd: "長押しで{usd}購入",
  holdHint: "ボタンが光りきるまで押し続けてください",
  payWith: "支払い方法",
  usdcOnBase: "Base上のUSDC",
  paid: "お支払い",
  got: "受取",
  pause: "一時停止",
  marketClip: "マーケットクリップ",
  boughtShort: "{n}人購入",
  boughtNone: "0人購入",
  copiedShort: "コピー済",
  soundOff: "消音中",
  soundOn: "音あり",
  sinceShort: "以降 {x}",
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
  noneHeld: "取扱銘柄をまだ保有していません。フィードで購入してから戻ってきてください。",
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
  worthNow: "現在の評価額",
  dayMove: "24時間で {usd} ({pct})",
  chartNote: "直近5日間(現在の保有数で計算)",
  holdingTitle: "保有中",
  stocksCount: "{n}銘柄",
  stockOne: "1銘柄",
  toSpend: "使えるUSDC",
  postClip: "クリップを投稿",
  yourClips: "あなたのクリップ",
  clipsBought: "{n}人がここから購入",
  clipsBoughtOne: "1人がここから購入",
  mineConnect: "ウォレットを接続すると保有株が表示されます。",
  mineEmpty: "取扱銘柄はまだ保有していません。",
  sellAll: "すべて売却",
  selling: "売却中…",
  soldFor: "{usd}で売却しました",
  browse: "フィードを見る",
  homeOpen: "アプリを開く",
  homeHow: "使い方",
  homeTitle1: "動画を見る。",
  homeTitle2: "株を買う。",
  homeLede:
    "自分が持っている株について語る人たちのショート動画。どの動画にも、その株をBaseで5ドル分買えるボタンが付いています。投稿者が売ると、ボタンは使えなくなります。",
  homeTest: "Baseのテストネットワークで動くテスト版です。株もドルも本物ではなく、実際のお金は動きません。",
  homeNotUs: "視聴はどなたでもできます。米国からは購入できません。",
  homeStep1: "見る",
  homeStep1Body: "投稿者が自分の保有株について話します。動画には保有額の目安と、投稿時の価格が表示されます。",
  homeStep2: "5ドルから買う",
  homeStep2Body: "ボタンを長押しして、Base上のUSDCで5ドル、20ドル、50ドル分を購入。株は自分のウォレットに届きます。",
  homeStep3: "自分も投稿する",
  homeStep3Body: "株を持てば、自分の購入ボタンが付いた動画を投稿できます。",
  homeRulesTitle: "動画の信頼を支える仕組み",
  homeRule1: "投稿者は保有が必須",
  homeRule1Body: "購入ボタンは、投稿者のウォレットがその株を持っている間だけ使えます。購入のたびにBase上で確認されます。",
  homeRule2: "売れば分かる",
  homeRule2Body: "投稿者が売ると、動画に「売却済」と表示され、ボタンは閉じます。",
  homeRule3: "すべての動画に日付",
  homeRule3Body: "投稿時刻はBaseに記録されます。そのときの価格とその後の値動きが動画に表示され、編集も削除もできません。",
  homeCreators: "株を持っていますか？動画を投稿しましょう。",
  homeCreatorsBody:
    "あなたの動画を通じた購入ごとに、1%がすぐにあなたのウォレットへ支払われます。投稿には、その株を約10ドル分保有している必要があります。",
  homeSmall: "動画は投稿者個人の見解であり、投資助言ではありません。株式トークンは値下がりすることがあります。米国からは購入できません。",
  about: "PopChingについて",
  hackathon: "BaseのStocks Maxxingハッカソンのために作りました",
  buySound: "購入時の効果音",
  on: "オン",
  off: "オフ",

  exampleClip: "サンプル動画(AI生成)",
  guestWallet: "ゲストで試す",
  browserWallet: "ブラウザのウォレット",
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
    "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却すればリンクは終了。これはテスト版なので、株もドルも本物ではありません。",
  homeStatus: "現在の状況",
  homeStatusBody:
    "PopChingは、Baseのトークン化株式アプリの企画「Stocks Maxxing」に向けて公開しながら開発しています。期間は2026年12月5日までです。",
  homeNow: "いま",
  homeNowBody:
    "テスト版がBaseのテストネットワークで動いています。ゲストで開くと、テスト用の100ドルで株を試し買いできます。価格は実際の値です。",
  homeNowSoon:
    "アプリをお試しモードで公開しています。お試し用の100ドルを受け取り、実際の価格で購入して、自分のクリップも投稿できます。お試しはブラウザの中だけで動くので、チェーンにはまだ何も記録されません。",
  homeNext: "次に",
  homeNextBody: "同じコントラクトをBaseで動かし、本物の株式トークンを5ドルから買えるようにします。",
  homeNextSoon:
    "まずBaseのテストネットワークでコントラクトを動かし、その後Base本体で本物の株式トークンを5ドルから買えるようにします。",
  homeSmallTest:
    "これはテスト版で、本物の株もお金も扱っていません。動画はAIで作成したサンプルで、登場する人物は実在しません。",

  you: "あなた",
  trialName: "お試し",
  trialTitle: "お試しモード",
  trialNote: "お試しモードです。価格は実際の値ですが、ドルは架空で、チェーンには何も記録されません。",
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
  trialClip: "お試しクリップ(このブラウザだけに表示)",
  trialPosted: "お試しクリップをフィードに追加しました",
  trialPostedHint:
    "このブラウザでだけ見られます。{ticker}を保有している間は購入ボタンが使え、売却すると閉じます。",
  trialPostNote: "お試しモードでは、クリップはこのブラウザの中に保存され、どこにも投稿されません。",
  pitchBodyTrial:
    "クリエイターのリンクは、本人がその株を保有している間だけ使えます。売却すればリンクは終了。いまはお試しモードなので、ドルは架空で、チェーンには何も記録されません。",
  homeTrial: "お試しモードで公開中です。架空のドルを使い、価格は実際の値。実際のお金は動きません。",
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
