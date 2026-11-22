"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Spark } from "@/components/Chart";
import { Coins } from "@/components/Coins";
import { Move } from "@/components/Slide";
import { StockLogo } from "@/components/StockLogo";
import { usd } from "@/lib/format";
import { useCandles, useReducedMotion } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { playKaChing, primeKaChing } from "@/lib/kaching";
import { nameOf } from "@/lib/names";
import type { StockView } from "@/lib/types";
import { ClipCard, type Clip } from "./ClipCard";

const HOLD_MS = 650;
const WIN_MS = 3600;

/**
 * The app's buy button, to try on the page. Holding it does what a buy ends
 * on in the app, the cat, the coins and the sound, and buys nothing.
 */
export function HoldDemo({ stock }: { stock: StockView | null }) {
  const { lang, t } = useLang();
  const [state, setState] = useState<"idle" | "holding" | "won">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { data: candles } = useCandles(stock?.ticker ?? "", !!stock);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  function win() {
    setState("won");
    playKaChing();
    timer.current = setTimeout(() => setState("idle"), WIN_MS);
  }

  function start() {
    if (state !== "idle") return;
    // The press is what lets the sound play when the hold is done.
    primeKaChing();
    setState("holding");
    timer.current = setTimeout(win, HOLD_MS);
  }

  function end() {
    if (state !== "holding") return;
    if (timer.current) clearTimeout(timer.current);
    setState("idle");
  }

  const up = (stock?.change ?? 0) >= 0;

  return (
    <article className="demo">
      <div className="demo-words">
        <h3>{t("homeTryHold")}</h3>
        <p>{t("homeTryHoldBody")}</p>
      </div>

      <div className="pop">
        {state === "won" && (
          <div className="pop-win" aria-hidden="true">
            <p className="win-title">{t("bought")}</p>
            <div className="win-stage">
              <span className="win-glow" />
              <Coins />
              <span className="win-cat" />
            </div>
          </div>
        )}

        <div className="dock">
          {state !== "won" && <span className="peek" aria-hidden="true" />}
          {stock && (
            <div className="strip">
              <StockLogo ticker={stock.ticker} className="token" />
              <span className="strip-id">
                <b>{stock.ticker}</b>
                <small>{lang === "ja" ? stock.ja : stock.name}</small>
              </span>
              <span className={up ? "lit-up" : "lit-down"}>
                <Spark candles={candles} />
              </span>
              <span className="strip-px">
                <b>{usd(stock.price / stock.multiplier)}</b>
                <small className={up ? "lit-up" : "lit-down"}>
                  <Move value={stock.change} /> {t("today")}
                </small>
              </span>
            </div>
          )}
          <button
            type="button"
            className="hold"
            data-holding={state === "holding"}
            style={{ "--hold-ms": `${HOLD_MS}ms` } as CSSProperties}
            onPointerDown={start}
            onPointerUp={end}
            onPointerLeave={end}
            onPointerCancel={end}
            onContextMenu={(e) => e.preventDefault()}
            // A click with no pointer behind it came from the keyboard.
            onClick={(e) => e.detail === 0 && state === "idle" && win()}
          >
            <span>
              {state === "won" ? t("bought") : state === "holding" ? t("keepHolding") : t("holdToBuyUsd", { usd: "$5" })}
            </span>
          </button>
        </div>
        <p className="demo-fine">{t("homeTryHoldNote")}</p>
      </div>
    </article>
  );
}

/**
 * The rule the app runs on, as a switch: while the creator holds the stock
 * their clip has a buy button, and when they sell it closes.
 */
export function SoldDemo({ clip }: { clip: Clip | null }) {
  const { t } = useLang();
  const reduced = useReducedMotion();
  const [sold, setSold] = useState(false);
  const touched = useRef(false);
  const card = useRef<HTMLElement>(null);

  // Shown once by itself, the first time the card is on screen: sold, then back.
  useEffect(() => {
    const el = card.current;
    if (!el || reduced) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        timers.push(setTimeout(() => !touched.current && setSold(true), 1200));
        timers.push(setTimeout(() => !touched.current && setSold(false), 3900));
      },
      { threshold: 0.7 },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [reduced]);

  return (
    <article className="demo" ref={card}>
      <div className="demo-words">
        <h3>{t("homeTrySell")}</h3>
        <p>{t("homeTrySellBody")}</p>
      </div>

      <div className="sell">
        {clip ? <ClipCard clip={clip} sold={sold} proof={t("holds", { band: "$100+" })} /> : <div className="clip" />}
        <div className="sell-side">
          <button
            type="button"
            className="switch-row"
            role="switch"
            aria-checked={sold}
            onClick={() => {
              touched.current = true;
              setSold((was) => !was);
            }}
          >
            <span>{t("homeTrySwitch", { name: clip ? nameOf(clip.call.creator) : "…" })}</span>
            <span className="switch" aria-hidden="true" />
          </button>
          {/* What the clip's buy button does in each case. A picture of it: nothing here buys. */}
          {sold ? (
            <p className="closed">{t("closedLink")}</p>
          ) : (
            <p className="sell-open">{t("buyOf", { usd: "$5", ticker: clip?.stock.ticker ?? "" })}</p>
          )}
        </div>
      </div>
    </article>
  );
}
