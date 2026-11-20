"use client";

import Link from "next/link";
import { byteLength, day, pct, usd, usdCompact } from "@/lib/format";
import { CLIP_SECONDS, priceAt, useCandles, useClipClock } from "@/lib/hooks";
import { useLang, type Translate } from "@/lib/i18n";
import { nameOf, sealOf } from "@/lib/names";
import { hueStyle } from "@/lib/stocks";
import type { CallView, StockView } from "@/lib/types";
import { Candles, Seal, SpeedLines, soundFor } from "./ink";

/** When each part of the page inks in, in seconds. */
const AT = {
  stock: 0.15,
  sound: 0.85,
  chart: 3,
  chartDrawn: 7,
  says: 8,
  seal: 9.6,
  end: CLIP_SECONDS,
};

const BEATS: [number, number][] = [
  [0, AT.chart],
  [AT.chart, AT.says],
  [AT.says, 12],
  [12, AT.end],
];

const clamp = (n: number) => Math.min(1, Math.max(0, n));

function styleLabel(style: number, t: Translate): string {
  if (style === 1) return t("styleEarnings");
  if (style === 2) return t("styleNews");
  return t("styleHold");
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
  } else {
    lines.push(t("poolLine", { pool: usdCompact(stock.pool) }));
  }
  return lines.join(" ");
}

export type ClipProps = {
  stock: StockView;
  /** The creator's call, or nothing for an automatic clip. */
  call?: CallView;
  /** Plays while true. An inactive clip waits as a blank page. */
  active: boolean;
  /** False where the visitor may not buy. */
  canBuy: boolean;
  onBuy?: () => void;
  /** Draw the page finished and still, for previews. */
  still?: boolean;
  /** Override the creator's line, for the preview while they type. */
  lineOverride?: string;
};

/**
 * One clip: a manga page of three panels, in the stock's own colour, that
 * inks itself in over fifteen seconds. The stock, then its chart, then the creator's words and seal.
 */
export function Clip({ stock, call, active, canBuy, onBuy, still, lineOverride }: ClipProps) {
  const { lang, t } = useLang();
  const clock = useClipClock(active && !still);
  const time = still ? CLIP_SECONDS : clock;
  const { data: candles } = useCandles(stock.ticker, active || !!still);

  const up = stock.change >= 0;
  const name = lang === "ja" ? stock.ja : stock.name;
  const sharePrice = stock.price / stock.multiplier;
  const line = lineOverride ?? call?.line ?? "";

  const posted = call ? priceAt(candles, call.postedAt) : null;
  const postedShare = posted !== null ? posted / stock.multiplier : null;
  const since = posted ? ((stock.price - posted) / posted) * 100 : null;

  const sold = !!call && !call.open;
  let buyLabel = t("buyOf", { usd: "$5", ticker: stock.ticker });
  if (sold) buyLabel = t("closedLink");
  else if (!canBuy) buyLabel = t("notHere");

  const count = !call
    ? null
    : call.buyers === 0
      ? sold
        ? null
        : t("noneBought")
      : call.buyers === 1
        ? t("boughtCountOne")
        : t("boughtCount", { n: call.buyers });

  return (
    <article className="page" style={hueStyle(stock.ticker)} data-still={!!still} aria-label={`${stock.ticker} ${pct(stock.change)}`}>
      <div className="beats" aria-hidden="true">
        {BEATS.map(([from, to], i) => (
          <i key={i}>
            <b style={{ transform: `scaleX(${clamp((time - from) / (to - from))})` }} />
          </i>
        ))}
      </div>

      {/* Panel one: the stock */}
      <section className="koma koma-a" data-on={time >= AT.stock}>
        <div className="koma-in">
          <SpeedLines seed={stock.ticker} />
          <span className="rail" aria-hidden="true">
            ストックアップ
          </span>
          <div className="who">
            <p className="kicker">
              {call && <span className="tag">{styleLabel(call.style, t)}</span>}
              <span className="co">{name}</span>
            </p>
            <h2 className="ticker" data-long={stock.ticker.length > 4}>
              {stock.ticker}
            </h2>
          </div>
          <p className="move" data-up={up}>
            {up ? "▲" : "▼"} {pct(stock.change).replace(/^[+−]/, "")}
            <small>{t("today")}</small>
          </p>
        </div>
      </section>
      <span className="sfx" data-on={time >= AT.sound} data-up={up} aria-hidden="true">
        {soundFor(stock.change)}
      </span>

      {/* Panel two: the chart */}
      <section className="koma koma-b" data-on={time >= AT.chart}>
        <div className="koma-in">
          <div className="chart-tone" />
          {candles?.length ? (
            <Candles
              candles={candles}
              progress={clamp((time - AT.chart - 0.2) / (AT.chartDrawn - AT.chart - 0.2))}
              markAt={call?.postedAt}
              markLabel={call ? t("postedAt") : undefined}
            />
          ) : null}
          <dl className="prices">
            <div className="px">
              <dt>{t("now")}</dt>
              <dd>{usd(sharePrice)}</dd>
            </div>
            {call && postedShare !== null && since !== null && time >= AT.chartDrawn - 0.4 && (
              <div className="px px-then">
                <dt>{t("callPrice")}</dt>
                <dd>
                  {usd(postedShare)}
                  <span className="px-since" data-up={since >= 0}>
                    {pct(since, 1)}
                  </span>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </section>

      {/* Panel three: who says so */}
      <section className="koma koma-c" data-on={time >= AT.says}>
        <div className="koma-in">
          {call || lineOverride !== undefined ? (
            <div className="says">
              <p className="bubble" data-size={byteLength(line) <= 54 ? "l" : byteLength(line) <= 100 ? "m" : "s"}>
                {line || "…"}
              </p>
              {call && (
                <Link className="by" href={`/u/${call.creator}`}>
                  <Seal text={sealOf(call.creator)} on={time >= AT.seal} />
                  <span className="by-text">
                    <span className="by-name">{nameOf(call.creator)}</span>
                    <span className="by-proof">
                      {sold ? (
                        <strong>{t("sold")}</strong>
                      ) : (
                        <strong>{t("holds", { band: `$${call.band.toLocaleString("en-US")}+` })}</strong>
                      )}
                    </span>
                    <span className="by-proof">
                      {postedShare !== null
                        ? t("calledAt", { date: day(call.postedAt, lang), price: usd(postedShare) })
                        : t("calledOn", { date: day(call.postedAt, lang) })}
                    </span>
                  </span>
                </Link>
              )}
              {sold && call && time >= AT.seal && (
                <p className="sold-stamp">
                  売
                  <small>
                    {call.closedAt ? t("soldOn", { date: day(call.closedAt, lang) }) : t("sold")}
                  </small>
                </p>
              )}
            </div>
          ) : (
            <div className="says">
              <p className="narration">{narration(stock, name, t)}</p>
              <p className="desk">{t("desk")}</p>
            </div>
          )}
        </div>
      </section>

      <footer className="buybar">
        <button type="button" className="buy" onClick={onBuy} disabled={sold || !canBuy || !onBuy}>
          {buyLabel}
        </button>
        {count && <span className="count">{count}</span>}
      </footer>
    </article>
  );
}
