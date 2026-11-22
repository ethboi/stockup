"use client";

import { useMemo } from "react";
import { HoldingsIcon, HomeIcon, PlusIcon } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { Move, Slide } from "@/components/Slide";
import { StockLogo } from "@/components/StockLogo";
import { APP_NAME } from "@/lib/brand";
import { IS_PRETEND, MODE, TRIAL } from "@/lib/chain";
import { usd } from "@/lib/format";
import { appLink } from "@/lib/hosts";
import { useFeed, useReducedMotion } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { isExample, isTrialWallet } from "@/lib/names";
import type { StockView } from "@/lib/types";
import { ClipCard, type Clip } from "./ClipCard";
import { HoldDemo, SoldDemo } from "./Demos";

type Showcase = { clips: Clip[]; stocks: StockView[]; canBuy: boolean };

/** How many clips the wall holds. */
const WALL = 6;

/** What the page shows off: the open clips most people have bought through, and every listed stock. */
function useShowcase(): Showcase | null {
  const { data } = useFeed();
  return useMemo(() => {
    if (!data) return null;
    const stocks = new Map(data.stocks.map((s) => [s.ticker, s]));
    const clips = data.calls
      // Never a visitor's own trial clip: this page shows what everyone sees.
      .filter((c) => c.open && c.video && !isTrialWallet(c.creator) && stocks.has(c.ticker))
      .sort((a, b) => b.buyers - a.buyers || b.id - a.id)
      .slice(0, WALL)
      .map((call) => ({ call, stock: stocks.get(call.ticker)! }));
    return { clips, stocks: data.stocks, canBuy: data.canBuy };
  }, [data]);
}

/** Where the build is: trial mode, then Base's test network, then Base. */
const STAGES = ["homeStageTrial", "homeStageTest", "homeStageBase"] as const;
const STAGE_NOW = TRIAL ? 0 : MODE === "base" ? 2 : 1;

/**
 * The home page. One screen of words, and under it the app itself: prices
 * running past, the clips on the feed playing, and its two rules to try by
 * hand. The app also plays in a phone beside the headline.
 */
export function HomePage() {
  const { lang, setLang, t } = useLang();
  const show = useShowcase();
  const open = appLink("/");
  const top = show?.clips[0] ?? null;

  return (
    <div className="site">
      <header className="site-in site-nav">
        <a className="logo" href={open} aria-label={APP_NAME}>
          <LogoMark />
          <span className="logo-word">{APP_NAME}</span>
        </a>
        <div className="site-nav-acts">
          <div className="lang" role="group" aria-label={t("language")}>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
              EN
            </button>
            <button type="button" lang="ja" aria-pressed={lang === "ja"} onClick={() => setLang("ja")}>
              日本語
            </button>
          </div>
          <a className="site-pill" href={open}>
            {t("homeOpen")}
          </a>
        </div>
      </header>

      <main>
        <section className="site-in hero">
          <div className="hero-words">
            <h1>
              <span>{t("homeTitle1")}</span> <span>{t("homeTitle2")}</span>
            </h1>
            <p className="hero-lede">{t("homeLede")}</p>
            <div className="hero-acts">
              <a className="cta" href={open}>
                {t("homeOpen")}
              </a>
              <a className="hero-how" href="#how">
                {t("homeHow")}
              </a>
            </div>
            <p className="hero-note">
              <span className="hack-dot" aria-hidden="true" />
              {t("hackathon")}
              {". "}
              {TRIAL ? t("homeTrial") : IS_PRETEND ? t("homeTest") : t("homeNotUs")}
            </p>
          </div>

          <div className="hero-art">
            <Phone show={top} canBuy={show?.canBuy ?? true} href={top ? appLink(`/c/${top.call.id}`) : open} />
            {/* The lucky cat stands by the phone, with a few coins in the air. */}
            <span className="hero-cat" aria-hidden="true" />
            <span className="hero-coin" data-n="1" aria-hidden="true" />
            <span className="hero-coin" data-n="2" aria-hidden="true" />
            <span className="hero-coin" data-n="3" aria-hidden="true" />
          </div>
        </section>

        <Tape stocks={show?.stocks ?? []} />

        <section className="site-in wall">
          <div className="wall-head">
            <h2>{t("homeFeed")}</h2>
            {/* The clips a test build starts with are examples, and the page says so beside them. */}
            {show?.clips.some((clip) => isExample(clip.call.creator)) && <p>{t("homeFeedExamples")}</p>}
          </div>
          <div className="wall-row">
            {show
              ? show.clips.map((clip) => (
                  <ClipCard key={clip.call.id} clip={clip} href={appLink(`/c/${clip.call.id}`)} />
                ))
              : // The cards' places, until the feed has answered.
                Array.from({ length: WALL }, (_, i) => <div key={i} className="clip" />)}
          </div>
        </section>

        <section className="site-in try" id="how">
          <h2 className="visually-hidden">{t("homeHow")}</h2>
          <HoldDemo stock={top?.stock ?? null} />
          <SoldDemo clip={show?.clips[1] ?? top} />
        </section>

        <section className="site-in outro">
          <div className="outro-words">
            <h2>{t("homeCreators")}</h2>
            <p>{t("homeCreatorsBody")}</p>
            <a className="site-pill site-pill-big" href={appLink("/new")}>
              {t("postClip")}
            </a>
          </div>

          <div className="stages">
            <h3>{t("homeStatus")}</h3>
            <ol>
              {STAGES.map((key, i) => (
                <li key={key} data-state={i < STAGE_NOW ? "done" : i === STAGE_NOW ? "now" : "next"}>
                  {t(key)}
                  {i === STAGE_NOW && <small>{t("homeStageNow")}</small>}
                </li>
              ))}
            </ol>
            <p>{t("homeStatusBody")}</p>
          </div>
        </section>
      </main>

      <footer className="site-in site-foot">
        <span className="logo">
          <LogoMark />
          <span className="logo-word">{APP_NAME}</span>
        </span>
        <p>
          {t("hackathon")}
          {". "}
          {IS_PRETEND ? t("homeSmallTest") : t("homeSmall")}
        </p>
      </footer>

      {/* On a phone the way into the app stays in reach, under the thumb. */}
      <a className="cta site-stick" href={open}>
        {t("homeOpen")}
      </a>
    </div>
  );
}

/** Every listed stock running past with its price today, like the board over a trading floor. */
function Tape({ stocks }: { stocks: StockView[] }) {
  return (
    <div className="site-tape" aria-hidden="true">
      {/* Written out twice, so the run can loop without a seam. */}
      <div className="site-tape-run">
        {[...stocks, ...stocks].map((s, i) => (
          <span key={i}>
            <StockLogo ticker={s.ticker} className="tape-logo" />
            <b>{s.ticker}</b>
            <span>{usd(s.price / s.multiplier)}</span>
            <span className={s.change >= 0 ? "lit-up" : "lit-down"}>
              <Move value={s.change} />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The app, playing in a phone. It is the real clip component with the live
 * feed behind it, shrunk to fit and made untouchable: a tap anywhere on it
 * opens the clip in the app.
 */
function Phone({ show, canBuy, href }: { show: Clip | null; canBuy: boolean; href: string }) {
  const { t } = useLang();
  const reduced = useReducedMotion();

  return (
    <div className="phone">
      <div className="phone-screen" inert>
        <div className="main" data-feed="true">
          <div className="bar" data-over="true">
            <span className="logo">
              <LogoMark />
            </span>
            <span className="wallet" data-trial={TRIAL}>
              {TRIAL ? t("trialName") : t("connect")}
            </span>
          </div>
          <div className="feedtabs">
            <button type="button" aria-pressed="true">
              {t("tabYou")}
            </button>
            <button type="button" aria-pressed="false">
              {t("tabMarket")}
            </button>
          </div>
          <div className="feed">
            <div className="slot">
              {show ? (
                <Slide
                  stock={show.stock}
                  call={show.call}
                  active
                  canBuy={canBuy}
                  onBuy={() => {}}
                  still={reduced}
                  preview
                />
              ) : (
                <div className="media media-wait" />
              )}
            </div>
          </div>
        </div>
        <div className="tabs" data-feed="true">
          <span className="phone-tab" data-on="true">
            <HomeIcon />
            {t("feed")}
          </span>
          <span className="phone-tab">
            <span className="tab-plus">
              <PlusIcon />
            </span>
          </span>
          <span className="phone-tab">
            <HoldingsIcon />
            {t("mine")}
          </span>
        </div>
      </div>
      <a className="phone-link" href={href} aria-label={t("homeOpen")} />
    </div>
  );
}
