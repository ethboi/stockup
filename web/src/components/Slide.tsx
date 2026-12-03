"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { APP_NAME } from "@/lib/brand";
import { day, pct, usd, usdCompact } from "@/lib/format";
import { stillOf } from "@/lib/cards";
import { appLink } from "@/lib/hosts";
import { priceAt, useCandles } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { toggleFollow, useFollows } from "@/lib/follows";
import { isExample, isTrialWallet } from "@/lib/names";
import { setMuted, useMuted } from "@/lib/sound";
import { hueStyle } from "@/lib/stocks";
import { StockLogo } from "./StockLogo";
import type { CallView, StockView } from "@/lib/types";
import { useMe, useNames } from "@/lib/wallets";
import { Avatar } from "./Avatar";
import { Candles } from "./Chart";
import { CollectButton } from "./CollectButton";
import { BuyersIcon, CheckIcon, FallIcon, PlayIcon, PlusIcon, RiseIcon, ShareIcon, SoundOffIcon, SoundOnIcon } from "./icons";

/** An arrow and a figure, so a move never rests on colour alone. */
export function Move({ value, digits = 2 }: { value: number; digits?: number }) {
  return (
    <>
      {value >= 0 ? <RiseIcon className="tri" /> : <FallIcon className="tri" />}
      {pct(value, digits).replace(/^[+−]/, "")}
    </>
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
  /** Shown as a picture of the app, on the home page: always silent. */
  preview?: boolean;
};

/**
 * One clip in the feed. A creator's call plays their video, with their name,
 * their words and the stock laid over it. A stock nobody has called yet gets
 * a market board drawn from its numbers instead. On a clip the stock rides
 * along as a small tag with a buy chip; a board gets a full-width button.
 */
export function Slide({ stock, call, tape, active, canBuy, onBuy, still, preview }: SlideProps) {
  const { t } = useLang();
  const nameOf = useNames();
  const sound = useMuted();
  const muted = sound || !!preview;
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const { data: candles } = useCandles(stock.ticker, active || !!still);

  const video = call?.video ?? null;
  // An example clip's first clear frame, shown until the video can play, so it never opens on a black box.
  const poster = call ? stillOf(call) : undefined;
  const sold = !!call && !call.open;
  // An example clip is on no chain, so it has no date, no holding and no buyers to show.
  const stamped = !!call && call.postedAt > 0;
  const up = stock.change >= 0;
  const name = stock.name;
  const sharePrice = stock.price / stock.multiplier;

  // The price at posting comes with the call; this browser's own chart is the fallback.
  const posted = call ? (call.calledPrice ?? priceAt(candles, call.postedAt)) : null;
  const postedShare = posted !== null ? posted / stock.multiplier : null;
  // Once the creator sold, the call is measured to the price they sold at.
  const end = call && !call.open && call.closedPrice ? call.closedPrice : stock.price;
  const since = posted ? ((end - posted) / posted) * 100 : null;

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
    // A trial clip exists in this browser only, so what is shared is the stock.
    const shared = call && !isTrialWallet(call.creator);
    const url = `${location.origin}${shared ? `/c/${call.id}` : `/s/${stock.ticker}`}`;
    try {
      if (navigator.share) await navigator.share({ url, title: `${stock.ticker} on ${APP_NAME}` });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {}
  }

  const bandLabel = call ? `$${call.band.toLocaleString("en-US")}+` : "";
  // Shown on the home page, a clip's links go to the app's own address.
  const to = (path: string) => (preview ? appLink(path) : path);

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
            poster={poster}
            preload={active || still ? "auto" : "metadata"}
            onLoadedData={() => setReady(true)}
          />
          <div className="media media-wait" data-gone={ready || !!poster} />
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

      {!video && (
        <>
          {tape && tape.length > 0 && (
            <div className="tape" aria-hidden="true">
              {/* Written out twice, so the run can loop without a seam. */}
              <div className="tape-run">
                {[...tape, ...tape].map((s, i) => (
                  <span key={i}>
                    <b>{s.ticker}</b>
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
              <span className={`board-move ${up ? "lit-up" : "lit-down"}`}>
                <Move value={stock.change} />
                <small>{t("today")}</small>
              </span>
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

      {sold && call && (
        <p className="sold-sign">
          <b>{t("sold")}</b>
          {call.closedAt > 0 && <span>{day(call.closedAt)}</span>}
        </p>
      )}

      <div className="bottom">
        <div className="over">
          <div className="meta">
            {/* On a clip, the stock rides along as a small tag above the creator's name. */}
            {video && (
              <div className="tag" data-sold={sold}>
                <StockLogo ticker={stock.ticker} className="token" />
                <span className="tag-id">
                  <b>{stock.ticker}</b>
                  <small>{name}</small>
                </span>
                <span className="tag-px">
                  <b>{usd(sharePrice)}</b>
                  <small className={up ? "lit-up" : "lit-down"}>
                    <Move value={stock.change} />
                  </small>
                </span>
                {!sold && canBuy && (
                  <button
                    type="button"
                    className="tag-buy"
                    onClick={onBuy}
                    aria-label={t("buyOf", { usd: "$5", ticker: stock.ticker })}
                  >
                    {t("buyShort", { usd: "$5" })}
                  </button>
                )}
              </div>
            )}
            {video && (sold || !canBuy) && (
              <p className="closed">
                {!canBuy ? t("notHere") : call && isTrialWallet(call.creator) ? t("closedOwn") : t("closedLink")}
              </p>
            )}

            {call ? (
              <>
                {/* The clips a test chain starts with are examples, and say so. */}
                {isExample(call.creator) && <p className="example-tag">{t("exampleClip")}</p>}
                {isTrialWallet(call.creator) && <p className="example-tag">{t("trialClip")}</p>}
                <Link className="who" href={to(`/u/${call.creator}`)}>
                  {nameOf(call.creator)}
                  {stamped && (
                    <span className="proof" data-sold={sold}>
                      {!sold && <CheckIcon />}
                      {sold ? t("sold") : t("holds", { band: bandLabel })}
                    </span>
                  )}
                </Link>
                {stamped && (
                  <p className="stamp-line">
                    {postedShare !== null
                      ? t("calledAt", { date: day(call.postedAt), price: usd(postedShare) })
                      : t("calledOn", { date: day(call.postedAt) })}
                    {since !== null && (
                      <span className={since >= 0 ? "lit-up" : "lit-down"}>{t("sinceShort", { x: pct(since, 1) })}</span>
                    )}
                  </p>
                )}
              </>
            ) : null}

            {/* A market clip says nothing the board above it does not, apart from a split. */}
            {call ? (
              <p className={video ? "caption" : "caption quote"}>{call.line}</p>
            ) : (
              stock.multiplier >= 1.5 && (
                <p className="caption">{t("split", { ticker: stock.ticker, m: Number(stock.multiplier.toFixed(2)) })}</p>
              )
            )}

            {!call && canBuy && (
              <Link className="nudge" href={to(`/new?stock=${stock.ticker}`)}>
                {t("postFirst", { ticker: stock.ticker })}
              </Link>
            )}
          </div>

          <aside className="rail">
            {call && (
              <span className="rail-item rail-who">
                <Link href={to(`/u/${call.creator}`)} aria-label={nameOf(call.creator)}>
                  <Avatar address={call.creator} />
                </Link>
                {/* The home page's picture of the app has no wallet behind it, and nothing to follow. */}
                {!preview && <FollowDot creator={call.creator} />}
              </span>
            )}
            {call && stamped && (
              <span className="rail-item">
                <span className="rail-ico">
                  <BuyersIcon />
                </span>
                {call.buyers === 0 ? t("boughtNone") : t("boughtShort", { n: call.buyers })}
              </span>
            )}
            {call && stamped && !preview && <CollectButton call={call} look="rail" />}
            <button type="button" className="rail-item" onClick={share}>
              <span className="rail-ico">
                <ShareIcon />
              </span>
              {copied ? t("copiedShort") : t("share")}
            </button>
            {video && (
              <button type="button" className="rail-item" onClick={() => setMuted(!muted)} aria-pressed={!muted}>
                <span className="rail-ico">{muted ? <SoundOffIcon /> : <SoundOnIcon />}</span>
                {muted ? t("soundOff") : t("soundOn")}
              </button>
            )}
          </aside>
        </div>

        {/* A market board has no clip to ride on, so it gets a full-width button. */}
        {!video && (
          <div className="dock">
            {sold ? (
              <p className="closed">{call && isTrialWallet(call.creator) ? t("closedOwn") : t("closedLink")}</p>
            ) : !canBuy ? (
              <p className="closed">{t("notHere")}</p>
            ) : (
              <button type="button" className="buy" onClick={onBuy}>
                {t("buyOf", { usd: "$5", ticker: stock.ticker })}
              </button>
            )}
          </div>
        )}
      </div>

      {video && (
        <div className="progress">
          <i ref={barRef} />
        </div>
      )}
    </article>
  );
}

/** Follow, on a creator's picture: a plus, or a tick once followed. Not on the visitor's own clip. */
function FollowDot({ creator }: { creator: `0x${string}` }) {
  const { t } = useLang();
  const nameOf = useNames();
  const me = useMe();
  const followed = useFollows().includes(creator.toLowerCase());
  if (isTrialWallet(creator) || (!!me && me.toLowerCase() === creator.toLowerCase())) return null;
  return (
    <button
      type="button"
      className="follow-dot"
      data-on={followed}
      aria-pressed={followed}
      aria-label={t(followed ? "unfollowName" : "followName", { name: nameOf(creator) })}
      onClick={() => toggleFollow(creator)}
    >
      {followed ? <CheckIcon /> : <PlusIcon />}
    </button>
  );
}
