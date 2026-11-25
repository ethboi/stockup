import type { Metadata } from "next";
import { LogoMark } from "@/components/Logo";
import { APP_NAME } from "@/lib/brand";
import { appLink, SITE_URL } from "@/lib/hosts";
import { pageMeta, SITE } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "How to use PopChing",
  description:
    "Step by step: watch a clip, buy the stock as a guest with test dollars, then post your own clip, filmed or made with an AI presenter.",
  url: `${SITE}/guide`,
});

type Step = { title: string; body: string; shot: string; alt: string };

const BUY: Step[] = [
  {
    title: "Open the app and swipe",
    body: "Each clip is one person talking about one stock they hold. Swipe up for the next. The price and today's move sit under the clip.",
    shot: "step-01",
    alt: "The feed: a creator's clip about NVIDIA with a Buy $5 button",
  },
  {
    title: "Tap Buy, then Try as a guest",
    body: "A guest wallet is made in your browser. No sign-up, no app to install. Already have Coinbase Wallet? Use that instead.",
    shot: "step-02",
    alt: "The buy sheet offering Try as a guest or Coinbase Wallet",
  },
  {
    title: "Get test dollars, pick an amount, hold the button",
    body: "$100 of test dollars arrive by themselves. Choose $5, $20 or $50 and keep pressing until the button fills. The creator gets 1%.",
    shot: "step-03",
    alt: "The buy sheet with $100 of test dollars added and the Hold to buy button",
  },
  {
    title: "You hold the stock",
    body: "The shares are in your wallet. Collect the creator's numbered card if you like. Everything you hold is under My stocks, with Sell all whenever you want.",
    shot: "step-05",
    alt: "The receipt: you and Leo both hold NVIDIA, with the card collected",
  },
];

const POST: Step[] = [
  {
    title: "Hold $10 of a stock, then tap +",
    body: "You can only post about a stock you hold. Pick it, add a video and one line about why you hold it.",
    shot: "step-07",
    alt: "The Post a clip page with Add a video and Make it with AI",
  },
  {
    title: "Don't want to film? Pick an AI presenter",
    body: "Tap Make it with AI and choose one of the ready-made presenters, each with their own voice and way of talking.",
    shot: "step-08",
    alt: "The studio with presenters to choose from",
  },
  {
    title: "Or describe your own",
    body: "Type who they are. Claude draws an original cartoon presenter, gives them a voice and writes their lines. It takes about a minute.",
    shot: "step-09",
    alt: "The Create your own form with a description of a grumpy robot cat",
  },
  {
    title: "Pick what they say",
    body: "Three ideas written from the live price, or Write with Claude for new ones. Change any word you like.",
    shot: "step-10",
    alt: "A drawn presenter's script, with ideas and a Write with Claude button",
  },
  {
    title: "Make the clip",
    body: "It's made right there in your browser in about 15 seconds: the presenter talking over the live chart, with captions and music.",
    shot: "step-10b",
    alt: "The clip being made, the drawn presenter mid-sentence",
  },
  {
    title: "Watch it, then use it",
    body: "Play it back. Happy? Use this clip. If not, change the words or the presenter and make another. Every one says it was made with AI.",
    shot: "step-11",
    alt: "The finished AI clip with Use this clip and Change it",
  },
  {
    title: "Post it and share the link",
    body: "Your clip goes in the feed with a buy button. Share the link anywhere. Every buy through it pays you 1%.",
    shot: "step-12",
    alt: "Your clip is live, with Copy link and Post on X",
  },
  {
    title: "Sell, and your link closes",
    body: "That's the one rule. The moment you sell, your clip stops selling the stock, so nobody buys what you've already dumped.",
    shot: "step-13",
    alt: "My stocks after selling everything",
  },
];

function Steps({ steps, from }: { steps: Step[]; from: number }) {
  return (
    <ol className="guide-steps">
      {steps.map((s, i) => (
        <li key={s.shot} className="guide-step">
          <figure className="guide-shot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/guide/${s.shot}.webp`} alt={s.alt} width={600} height={1298} loading={i + from > 3 ? "lazy" : "eager"} />
          </figure>
          <div className="guide-words">
            <span className="guide-n" aria-hidden="true">
              {i + from}
            </span>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A walk through the app, with screenshots of each step on the test build. */
export default function Guide() {
  const open = appLink("/");
  const home = SITE_URL ? `${SITE_URL}/` : "/home";
  return (
    <div className="site guide">
      <header className="site-in site-nav">
        <a className="logo" href={home} aria-label={APP_NAME}>
          <LogoMark />
          <span className="logo-word">{APP_NAME}</span>
        </a>
        <div className="site-nav-acts">
          <a className="site-pill" href={open}>
            Open the app
          </a>
        </div>
      </header>

      <main className="site-in">
        <section className="guide-top">
          <h1>How to use PopChing</h1>
          <p className="guide-lede">
            Watch short clips about stocks from people who hold them, and buy through their link. Or post your own, on
            camera or with an AI presenter. Two minutes, start to finish.
          </p>
          <p className="guide-note">
            This is the test build on Base&apos;s test network: the dollars and stocks are pretend, so try anything. The
            pictures are screenshots of it on a phone.
          </p>
          <nav className="guide-jump" aria-label="Parts of the guide">
            <a href="#buy">Buy through a clip</a>
            <a href="#post">Post your own clip</a>
          </nav>
        </section>

        <section id="buy" className="guide-part">
          <h2>Buy through a clip</h2>
          <Steps steps={BUY} from={1} />
        </section>

        <section id="post" className="guide-part">
          <h2>Post your own clip</h2>
          <Steps steps={POST} from={BUY.length + 1} />
        </section>

        <section className="guide-end">
          <h2>Try it now</h2>
          <p>Open the app, tap Buy on any clip and choose Try as a guest.</p>
          <a className="site-pill site-pill-big" href={open}>
            Open the app
          </a>
        </section>
      </main>
    </div>
  );
}
