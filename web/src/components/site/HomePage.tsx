"use client";

import { useMemo, useSyncExternalStore } from "react";
import { CheckIcon, HoldingsIcon, HomeIcon, PlusIcon } from "@/components/icons";
import { LogoMark } from "@/components/Logo";
import { Slide } from "@/components/Slide";
import { APP_NAME } from "@/lib/brand";
import { IS_PRETEND, READY, TRIAL } from "@/lib/chain";
import { day } from "@/lib/format";
import { appLink } from "@/lib/hosts";
import { useFeed } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { isTrialWallet } from "@/lib/names";
import type { CallView, StockView } from "@/lib/types";

type Showcase = { call: CallView; stock: StockView; canBuy: boolean; at: number };

/** The clip the page shows off: the open call most people have bought through. */
function useShowcase(): Showcase | null {
  const { data } = useFeed();
  return useMemo(() => {
    if (!data) return null;
    const call = data.calls
      // Never a visitor's own trial clip: this page shows what everyone sees.
      .filter((c) => c.open && c.video && !isTrialWallet(c.creator))
      .sort((a, b) => b.buyers - a.buyers || b.id - a.id)[0];
    const stock = call && data.stocks.find((s) => s.ticker === call.ticker);
    return call && stock ? { call, stock, canBuy: data.canBuy, at: data.at } : null;
  }, [data]);
}

const REDUCE = "(prefers-reduced-motion: reduce)";

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(REDUCE);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

/**
 * The home page: what PopChing is, in one screen and three short sections,
 * with the app itself playing in a phone beside the headline.
 */
export function HomePage() {
  const { lang, setLang, t } = useLang();
  const show = useShowcase();
  const open = appLink("/");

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
            <Phone show={show} href={show ? appLink(`/c/${show.call.id}`) : open} />
            {/* The lucky cat stands by the phone, with a few coins in the air. */}
            <span className="hero-cat" aria-hidden="true" />
            <span className="hero-coin" data-n="1" aria-hidden="true" />
            <span className="hero-coin" data-n="2" aria-hidden="true" />
            <span className="hero-coin" data-n="3" aria-hidden="true" />
          </div>
        </section>

        <section className="band" id="how">
          <div className="site-in">
            <h2>{t("homeHow")}</h2>
            <ol className="how-list">
              <li>
                <h3>{t("homeStep1")}</h3>
                <p>{t("homeStep1Body")}</p>
              </li>
              <li>
                <h3>{t("homeStep2")}</h3>
                <p>{t("homeStep2Body")}</p>
              </li>
              <li>
                <h3>{t("homeStep3")}</h3>
                <p>{t("homeStep3Body")}</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="band">
          <div className="site-in rules">
            <h2>{t("homeRulesTitle")}</h2>
            <ul className="rules-list">
              <li>
                {/* The same tags the app puts on a clip. */}
                <span className="proof">
                  <CheckIcon />
                  {t("holds", { band: `$${(show?.call.band || 100).toLocaleString("en-US")}+` })}
                </span>
                <div>
                  <h3>{t("homeRule1")}</h3>
                  <p>{t("homeRule1Body")}</p>
                </div>
              </li>
              <li>
                <span className="proof" data-sold="true">
                  {t("sold")}
                </span>
                <div>
                  <h3>{t("homeRule2")}</h3>
                  <p>{t("homeRule2Body")}</p>
                </div>
              </li>
              <li>
                {/* An example clip has no date of its own, so the tag shows today's. */}
                <span className="rules-date">
                  {show ? t("calledOn", { date: day(show.call.postedAt || Math.floor(show.at / 1000), lang) }) : "…"}
                </span>
                <div>
                  <h3>{t("homeRule3")}</h3>
                  <p>{t("homeRule3Body")}</p>
                </div>
              </li>
            </ul>
          </div>
        </section>

        {IS_PRETEND && (
          <section className="band" id="status">
            <div className="site-in status">
              <div className="status-words">
                <h2>{t("homeStatus")}</h2>
                <p>{t("homeStatusBody")}</p>
              </div>
              <dl className="status-list">
                <div data-now="true">
                  <dt>{t("homeNow")}</dt>
                  <dd>{READY ? t("homeNowBody") : t("homeNowSoon")}</dd>
                </div>
                <div>
                  <dt>{t("homeNext")}</dt>
                  <dd>{READY ? t("homeNextBody") : t("homeNextSoon")}</dd>
                </div>
              </dl>
            </div>
          </section>
        )}

        <section className="band">
          <div className="site-in">
            <div className="creators">
              <div>
                <h2>{t("homeCreators")}</h2>
                <p>{t("homeCreatorsBody")}</p>
              </div>
              <a className="site-pill site-pill-big" href={appLink("/new")}>
                {t("postClip")}
              </a>
            </div>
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
    </div>
  );
}

/**
 * The app, playing in a phone. It is the real clip component with the live
 * feed behind it, shrunk to fit and made untouchable: a tap anywhere on it
 * opens the clip in the app.
 */
function Phone({ show, href }: { show: Showcase | null; href: string }) {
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
                  canBuy={show.canBuy}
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
