"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { day, pct, usd, usdCompact } from "@/lib/format";
import { priceAt, useCandles } from "@/lib/hooks";
import { useLang, type Translate } from "@/lib/i18n";
import { nameOf, sealOf } from "@/lib/names";
import { setMuted, useMuted } from "@/lib/sound";
import { hueStyle } from "@/lib/stocks";
import type { CallView, StockView } from "@/lib/types";
import { Candles, Spark } from "./Chart";
import { BuyersIcon, CheckIcon, PlayIcon, ShareIcon, SoundOffIcon, SoundOnIcon } from "./icons";
import { Seal } from "./Seal";

/** The sound a move makes. Katakana in every language: it is lettering, not a label. */
function soundFor(change: number): string {
  if (change >= 5) return "ドドドッ";
  if (change >= 2) return "グンッ";
  if (change >= 0) return "じわっ";
  if (change > -2) return "しーん";
  if (change > -5) return "ガクッ";
  return "ズドーン";
}

/** What the desk says about a stock nobody has called. Numbers come straight from the feed. */
function narration(stock: StockView, name: string, t: Translate): string {
  const sharePrice = stock.price / stock.multiplier;
  const lines: string[] = [];
  if (stock.change >= 3) lines.push(t("moveUp", { name, x: pct(stock.change, 1).replace("+", "") }));
  else if (stock.change <= -3) lines.push(t("moveDown", { name, x: pct(stock.change, 1).replace("−", "") }));
  else lines.push(t("quiet", { name, price: usd(sharePrice), x: pct(stock.change, 1) }));

  if (stock.multiplier >= 1.5) {
    lines.push(t("split", { ticker: stock.ticker, m: Number(stock.multiplier.toFixed(2)) }));
  }
  return lines.join(" ");
}

/** An arrow and a figure, so a move never rests on colour alone. */
function Move({ value, digits = 2 }: { value: number; digits?: number }) {
  return (
    <>
      {value >= 0 ? "▲" : "▼"} {pct(value, digits).replace(/^[+−]/, "")}
    </>
  );
}

/** The day's move as a sound effect, with the figure under it. */
function Sfx({ change, label }: { change: number; label: string }) {
  return (
    <p className="sfx" data-up={change >= 0}>
      <b lang="ja" aria-hidden="true">
        {soundFor(change)}
      </b>
      <span>
        <Move value={change} />
        <small>{label}</small>
      </span>
    </p>
  );
}

export type SlideProps = {
  stock: StockView;
  /** The creator's call, or nothing for a market board. */
  call?: CallView;
  /** Every listed stock, for the tape across a market board. */
  tape?: StockView[];
  /** True for the clip that fills the screen. Only that one plays. */
  active: boolean;
  /** False where the visitor may not buy. */
  canBuy: boolean;
  onBuy: () => void;
  /** Hold everything still, for screenshots. */
  still?: boolean;
};

/**
 * One clip in the feed. A creator's call plays their video, with their seal,
 * their words and the stock laid over it. A stock nobody has called yet gets
 * a market board drawn from its numbers instead. Either way the dock at the
 * bottom is where it is bought.
 */
export function Slide({ stock, call, tape, active, canBuy, onBuy, still }: SlideProps) {
  const { lang, t } = useLang();
  const muted = useMuted();
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const { data: candles } = useCandles(stock.ticker, active || !!still);

  const video = call?.video ?? null;
  const sold = !!call && !call.open;
  const up = stock.change >= 0;
  const name = lang === "ja" ? stock.ja : stock.name;
  const sharePrice = stock.price / stock.multiplier;

  const posted = call ? priceAt(candles, call.postedAt) : null;
  const postedShare = posted !== null ? posted / stock.multiplier : null;
  const since = posted ? ((stock.price - posted) / posted) * 100 : null;

  // Play while this clip fills the screen. Rest at the start while it does not.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    if (still) {
      v.pause();
      v.currentTime = 1.2;
    } else if (active && !paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
      if (!active) v.currentTime = 0;
    }
    // Leaving the feed for another screen keeps this clip in memory, so it
    // has to be told to stop, or its sound would carry on underneath.
    return () => v.pause();
  }, [active, paused, muted, still, video]);

  // A clip that was paused starts playing again the next time it comes round.
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setPaused(false);
  }

  // The line along the bottom follows the video, without re-rendering the clip.
  useEffect(() => {
    if (!active || still || !video) return;
    let frame = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v && v.duration && barRef.current) {
        barRef.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, still, video]);

  async function share() {
    const url = `${location.origin}${call ? `/c/${call.id}` : `/s/${stock.ticker}`}`;
    try {
      if (navigator.share) await navigator.share({ url, title: `${stock.ticker} on Stock Up` });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {}
  }

  const bandLabel = call ? `$${call.band.toLocaleString("en-US")}+` : "";

  return (
    <article
      className="slide"
      style={hueStyle(stock.ticker)}
      data-kind={video ? "video" : "market"}
      data-active={active}
      data-sold={sold}
      data-still={!!still}
      aria-label={`${stock.ticker} ${pct(stock.change)}`}
    >
      {video ? (
        <>
          <video
            ref={videoRef}
            className="media"
            src={video}
            loop
            muted
            playsInline
            preload={active || still ? "auto" : "metadata"}
            onLoadedData={() => setReady(true)}
          />
          <div className="media media-wait" data-gone={ready} />
        </>
      ) : (
        <div className="media market" />
      )}
      <div className="shade shade-top" />
      <div className="shade shade-bottom" />

      {video && (
        <button
          type="button"
          className="media-tap"
          aria-label={paused ? t("play") : t("pause")}
          onClick={() => setPaused((p) => !p)}
        />
      )}
      {video && paused && !still && (
        <span className="paused">
          <PlayIcon />
        </span>
      )}

      {video ? (
        <Sfx change={stock.change} label={t("today")} />
      ) : (
        <>
          {tape && tape.length > 0 && (
            <div className="tape" aria-hidden="true">
              {/* Written out twice, so the run can loop without a seam. */}
              <div className="tape-run">
                {[...tape, ...tape].map((s, i) => (
                  <span key={i}>
                    {s.ticker}
                    <span>{(s.price / s.multiplier).toFixed(2)}</span>
                    <span className={s.change >= 0 ? "lit-up" : "lit-down"}>
                      <Move value={s.change} />
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
          <div className="board">
            <p className="board-kicker">{call ? nameOf(call.creator) : t("marketClip")}</p>
            <h2 className="board-ticker" data-long={stock.ticker.length > 4}>
              {stock.ticker}
            </h2>
            <p className="board-name">{name}</p>
            <div className="board-price">
              {usd(sharePrice)}
              <Sfx change={stock.change} label={t("today")} />
            </div>
            <Candles candles={candles} />
            <dl className="board-facts">
              <div>
                <dt>{t("factPool")}</dt>
                <dd>{usdCompact(stock.pool)}</dd>
              </div>
              <div>
                <dt>{t("factVolume")}</dt>
                <dd>{usdCompact(stock.volume)}</dd>
              </div>
            </dl>
          </div>
        </>
      )}

      <p className="tate" lang="ja" aria-hidden="true">
        {stock.ja}
      </p>

      {sold && call && (
        <p className="sold-stamp">
          <b lang="ja">売</b>
          <span>{call.closedAt ? t("soldOn", { date: day(call.closedAt, lang) }) : t("sold")}</span>
        </p>
      )}

      <div className="bottom">
        <div className="over">
          <div className="meta">
            {call ? (
              <>
                <Link className="who" href={`/u/${call.creator}`}>
                  {nameOf(call.creator)}
                  <span className="proof" data-sold={sold}>
                    {!sold && <CheckIcon />}
                    {sold ? t("sold") : t("holds", { band: bandLabel })}
                  </span>
                </Link>
                <p className="stamp-line">
                  {postedShare !== null
                    ? t("calledAt", { date: day(call.postedAt, lang), price: usd(postedShare) })
                    : t("calledOn", { date: day(call.postedAt, lang) })}
                </p>
              </>
            ) : (
              <p className="who">{t("desk")}</p>
            )}

            <p className={call && !video ? "caption quote" : "caption"}>{call ? call.line : narration(stock, name, t)}</p>

            {!call && canBuy && (
              <Link className="nudge" href={`/new?stock=${stock.ticker}`}>
                {t("postFirst", { ticker: stock.ticker })}
              </Link>
            )}
          </div>

          <aside className="rail">
            {call && (
              <Link className="rail-item rail-seal" href={`/u/${call.creator}`} aria-label={nameOf(call.creator)}>
                <span className="seal-disc">
                  <Seal text={sealOf(call.creator)} />
                </span>
              </Link>
            )}
            {call && (
              <span className="rail-item">
                <BuyersIcon />
                {call.buyers === 0 ? t("boughtNone") : t("boughtShort", { n: call.buyers })}
              </span>
            )}
            <button type="button" className="rail-item" onClick={share}>
              <ShareIcon />
              {copied ? t("copiedShort") : t("share")}
            </button>
            {video && (
              <button type="button" className="rail-item" onClick={() => setMuted(!muted)} aria-pressed={!muted}>
                {muted ? <SoundOffIcon /> : <SoundOnIcon />}
                {muted ? t("soundOff") : t("soundOn")}
              </button>
            )}
          </aside>
        </div>

        <div className="dock">
          {video && (
            <div className="strip">
              <span className="strip-ticker">{stock.ticker}</span>
              <span className="strip-mid">
                <span className="strip-name">{name}</span>
                <span className="strip-price">{usd(sharePrice)}</span>
              </span>
              <span className={up ? "lit-up" : "lit-down"}>
                <Spark candles={candles} />
              </span>
              <span className="strip-side">
                <span className={`chg ${up ? "lit-up" : "lit-down"}`}>
                  <Move value={stock.change} />
                </span>
                <small>{since !== null ? t("sinceCallPct", { x: pct(since, 1) }) : t("today")}</small>
              </span>
            </div>
          )}

          {sold ? (
            <p className="closed">{t("closedLink")}</p>
          ) : !canBuy ? (
            <p className="closed">{t("notHere")}</p>
          ) : (
            <button type="button" className="buy" onClick={onBuy}>
              <span className="buy-mark" lang="ja" aria-hidden="true">
                買
              </span>
              {t("buyOf", { usd: "$5", ticker: stock.ticker })}
            </button>
          )}
        </div>
      </div>

      {video && (
        <div className="progress">
          <i ref={barRef} />
        </div>
      )}
    </article>
  );
}
